import { randomBytes } from 'node:crypto';
import { env } from '../../config/env.js';
import {
  OrderStatus,
  PaymentMethod,
  Prisma,
  ProductStatus,
} from '../../generated/prisma/client.js';
import { AppError } from '../../lib/app-error.js';
import { enqueue } from '../../lib/jobs/index.js';
import type { MailLocale } from '../../lib/mailer/index.js';
import { prisma } from '../../lib/prisma.js';
import { invalidateCatalogCache, isProductUnexpired } from '../catalog/catalog.service.js';
import type { CreateOrderInput } from './orders.schema.js';

export interface OrderItemDto {
  id: string;
  productId: string;
  farmerId: string;
  payoutId: string | null;
  productTitleSnapshot: string;
  quantity: string;
  unitPrice: string;
  commissionRate: string;
  commissionAmount: string;
  lineTotal: string;
}

export interface OrderDto {
  id: string;
  orderNumber: string;
  consumerId: string;
  cityId: string;
  addressId: string | null;
  shippingAddressSnapshot: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  subtotal: string;
  deliveryFee: string;
  totalAmount: string;
  items: OrderItemDto[];
  statusHistory: Array<{
    id: string;
    fromStatus: OrderStatus | null;
    toStatus: OrderStatus;
    changedById: string;
    note: string | null;
    createdAt: Date;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateOrderResult {
  order: OrderDto;
  idempotentReplay: boolean;
}

const ORDER_INCLUDE = {
  items: {
    orderBy: { createdAt: 'asc' as const },
    select: {
      id: true,
      productId: true,
      farmerId: true,
      payoutId: true,
      productTitleSnapshot: true,
      quantity: true,
      unitPrice: true,
      commissionRate: true,
      commissionAmount: true,
      lineTotal: true,
    },
  },
  statusHistory: {
    orderBy: { createdAt: 'asc' as const },
    select: {
      id: true,
      fromStatus: true,
      toStatus: true,
      changedById: true,
      note: true,
      createdAt: true,
    },
  },
} as const;

type OrderWithRelations = Prisma.OrderGetPayload<{
  include: typeof ORDER_INCLUDE;
}>;

function toOrderDto(order: OrderWithRelations): OrderDto {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    consumerId: order.consumerId,
    cityId: order.cityId,
    addressId: order.addressId,
    shippingAddressSnapshot: order.shippingAddressSnapshot,
    status: order.status,
    paymentMethod: order.paymentMethod,
    subtotal: order.subtotal.toFixed(2),
    deliveryFee: order.deliveryFee.toFixed(2),
    totalAmount: order.totalAmount.toFixed(2),
    items: order.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      farmerId: item.farmerId,
      payoutId: item.payoutId,
      productTitleSnapshot: item.productTitleSnapshot,
      quantity: item.quantity.toFixed(3),
      unitPrice: item.unitPrice.toFixed(2),
      commissionRate: item.commissionRate.toFixed(2),
      commissionAmount: item.commissionAmount.toFixed(2),
      lineTotal: item.lineTotal.toFixed(2),
    })),
    statusHistory: order.statusHistory,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

function generateOrderNumber(): string {
  const datePart = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  const randomPart = randomBytes(4).toString('hex').toUpperCase();
  return `GH-${datePart}-${randomPart}`;
}

function aggregateAndSortItems(
  items: CreateOrderInput['items'],
): Array<{ productId: string; quantity: Prisma.Decimal }> {
  const byProductId = new Map<string, Prisma.Decimal>();
  for (const item of items) {
    const qty = new Prisma.Decimal(item.quantity.toFixed(3));
    const current = byProductId.get(item.productId);
    byProductId.set(item.productId, current ? current.add(qty) : qty);
  }

  return [...byProductId.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([productId, quantity]) => ({ productId, quantity }));
}

export async function createOrder(
  consumerId: string,
  idempotencyKey: string,
  input: CreateOrderInput,
  locale: MailLocale = 'en',
): Promise<CreateOrderResult> {
  const existingByKey = await prisma.order.findUnique({
    where: {
      consumerId_idempotencyKey: {
        consumerId,
        idempotencyKey,
      },
    },
    include: ORDER_INCLUDE,
  });

  if (existingByKey) {
    return {
      order: toOrderDto(existingByKey),
      idempotentReplay: true,
    };
  }

  const [consumer, address] = await Promise.all([
    prisma.user.findUnique({
      where: { id: consumerId },
      select: { id: true, email: true, isActive: true },
    }),
    prisma.address.findFirst({
      where: { id: input.addressId, userId: consumerId },
      include: {
        city: {
          select: {
            id: true,
            name: true,
            nameBn: true,
            deliveryFee: true,
            isActive: true,
          },
        },
      },
    }),
  ]);

  if (!consumer || !consumer.isActive) {
    throw AppError.unauthorized('User not found or inactive');
  }

  if (!address) {
    throw AppError.notFound('Delivery address not found');
  }

  if (!address.city.isActive) {
    throw AppError.badRequest('Delivery is not currently available in this city');
  }

  const aggregatedItems = aggregateAndSortItems(input.items);
  const productIds = aggregatedItems.map((item) => item.productId);
  const commissionRate = new Prisma.Decimal(env.COMMISSION_PERCENT).toDecimalPlaces(2);
  const deliveryFee = address.city.deliveryFee.toDecimalPlaces(2);
  const shippingAddressSnapshot = [
    address.recipientName,
    address.phone,
    address.streetAddress,
    address.area,
    address.city.name,
  ].join(', ');

  let createdOrder: OrderWithRelations;

  try {
    createdOrder = await prisma.$transaction(async (tx) => {
      const products = await tx.product.findMany({
        where: { id: { in: productIds } },
        include: {
          category: { select: { isActive: true } },
          cities: { select: { cityId: true } },
        },
      });

      const productMap = new Map(products.map((p) => [p.id, p]));
      const now = new Date();

      const itemCreates: Array<{
        productId: string;
        farmerId: string;
        productTitleSnapshot: string;
        quantity: Prisma.Decimal;
        unitPrice: Prisma.Decimal;
        commissionRate: Prisma.Decimal;
        commissionAmount: Prisma.Decimal;
        lineTotal: Prisma.Decimal;
      }> = [];

      let subtotal = new Prisma.Decimal(0);

      for (const reqItem of aggregatedItems) {
        const product = productMap.get(reqItem.productId);
        if (!product) {
          throw AppError.notFound(`Product ${reqItem.productId} not found`);
        }

        if (product.status !== ProductStatus.APPROVED || !product.category.isActive) {
          throw new AppError(
            400,
            'PRODUCT_NOT_ORDERABLE',
            `Product "${product.title}" is not available for ordering`,
          );
        }

        if (!isProductUnexpired(product.harvestDate, product.shelfLifeDays, now)) {
          throw new AppError(
            400,
            'PRODUCT_EXPIRED',
            `Product "${product.title}" has passed its freshness window`,
          );
        }

        const soldInCity = product.cities.some((pc) => pc.cityId === address.cityId);
        if (!soldInCity) {
          throw new AppError(
            400,
            'PRODUCT_NOT_AVAILABLE_IN_CITY',
            `Product "${product.title}" is not available for delivery in ${address.city.name}`,
          );
        }

        // Atomic conditional stock decrement prevents overselling under concurrency
        const stockUpdate = await tx.product.updateMany({
          where: {
            id: product.id,
            status: ProductStatus.APPROVED,
            stockQuantity: { gte: reqItem.quantity },
          },
          data: {
            stockQuantity: { decrement: reqItem.quantity },
          },
        });

        if (stockUpdate.count === 0) {
          throw AppError.conflict(`Insufficient stock for product "${product.title}"`);
        }

        const unitPrice = product.unitPrice.toDecimalPlaces(2);
        const lineTotal = unitPrice.mul(reqItem.quantity).toDecimalPlaces(2);
        const commissionAmount = lineTotal.mul(commissionRate).div(100).toDecimalPlaces(2);
        subtotal = subtotal.add(lineTotal);

        itemCreates.push({
          productId: product.id,
          farmerId: product.farmerId,
          productTitleSnapshot: product.title,
          quantity: reqItem.quantity,
          unitPrice,
          commissionRate,
          commissionAmount,
          lineTotal,
        });
      }

      const totalAmount = subtotal.add(deliveryFee).toDecimalPlaces(2);

      return tx.order.create({
        data: {
          orderNumber: generateOrderNumber(),
          consumerId,
          cityId: address.cityId,
          addressId: address.id,
          idempotencyKey,
          shippingAddressSnapshot,
          status: OrderStatus.PENDING,
          paymentMethod: PaymentMethod.COD,
          subtotal,
          deliveryFee,
          totalAmount,
          items: {
            create: itemCreates,
          },
          statusHistory: {
            create: {
              fromStatus: null,
              toStatus: OrderStatus.PENDING,
              changedById: consumerId,
              note: 'Order placed',
            },
          },
        },
        include: ORDER_INCLUDE,
      });
    });
  } catch (err: unknown) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      const replayed = await prisma.order.findUnique({
        where: {
          consumerId_idempotencyKey: {
            consumerId,
            idempotencyKey,
          },
        },
        include: ORDER_INCLUDE,
      });
      if (replayed) {
        return {
          order: toOrderDto(replayed),
          idempotentReplay: true,
        };
      }
    }
    throw err;
  }

  const orderDto = toOrderDto(createdOrder);

  // Side effects run strictly after transaction commit
  await invalidateCatalogCache();
  await enqueue('order.placed', {
    to: consumer.email,
    locale,
    orderNumber: orderDto.orderNumber,
    recipientName: address.recipientName,
    cityName: locale === 'bn' ? address.city.nameBn : address.city.name,
    totalAmount: orderDto.totalAmount,
    itemCount: orderDto.items.length,
  });

  return {
    order: orderDto,
    idempotentReplay: false,
  };
}
