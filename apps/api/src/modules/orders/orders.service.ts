import { randomBytes } from 'node:crypto';
import { env } from '../../config/env.js';
import {
  OrderStatus,
  PaymentMethod,
  Prisma,
  ProductStatus,
  type UserRole,
} from '../../generated/prisma/client.js';
import { AppError } from '../../lib/app-error.js';
import { enqueue } from '../../lib/jobs/index.js';
import type { MailLocale } from '../../lib/mailer/index.js';
import { computeEffectivePrice } from '../../lib/pricing.js';
import { prisma } from '../../lib/prisma.js';
import { invalidateCatalogCache, isProductUnexpired } from '../catalog/catalog.service.js';
import type {
  CancelOrderInput,
  CreateOrderInput,
  ListOrdersQuery,
  UpdateOrderStatusInput,
} from './orders.schema.js';

export const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  [OrderStatus.PENDING]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
  [OrderStatus.CONFIRMED]: [OrderStatus.COLLECTED, OrderStatus.CANCELLED],
  [OrderStatus.COLLECTED]: [OrderStatus.DELIVERED],
  [OrderStatus.DELIVERED]: [],
  [OrderStatus.CANCELLED]: [],
};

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
  review?: {
    id: string;
    rating: number;
    comment: string | null;
  } | null;
}

export interface OrderStatusHistoryDto {
  id: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  changedById: string;
  note: string | null;
  createdAt: Date;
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
  statusHistory: OrderStatusHistoryDto[];
  createdAt: Date;
  updatedAt: Date;
}

export interface AdminOrderDto extends OrderDto {
  consumer: {
    id: string;
    name: string;
    email: string;
  };
}

export interface FarmerOrderDto {
  id: string;
  orderNumber: string;
  cityId: string;
  cityName: string;
  cityNameBn: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  items: OrderItemDto[];
  farmerSubtotal: string;
  farmerCommissionTotal: string;
  farmerNetEarnings: string;
  statusHistory: OrderStatusHistoryDto[];
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateOrderResult {
  order: OrderDto;
  idempotentReplay: boolean;
}

export interface PaginatedOrdersResult<T> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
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
      review: {
        select: {
          id: true,
          rating: true,
          comment: true,
        },
      },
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

const ADMIN_ORDER_INCLUDE = {
  ...ORDER_INCLUDE,
  consumer: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
} as const;

type OrderWithRelations = Prisma.OrderGetPayload<{
  include: typeof ORDER_INCLUDE;
}>;

type AdminOrderRow = Prisma.OrderGetPayload<{
  include: typeof ADMIN_ORDER_INCLUDE;
}>;

function mapOrderItem(
  item: Omit<OrderWithRelations['items'][number], 'review'> & {
    review?: { id: string; rating: number; comment: string | null } | null;
  },
): OrderItemDto {
  return {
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
    ...(item.review !== undefined ? { review: item.review } : {}),
  };
}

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
    items: order.items.map(mapOrderItem),
    statusHistory: order.statusHistory,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

function toAdminOrderDto(order: AdminOrderRow): AdminOrderDto {
  return {
    ...toOrderDto(order),
    consumer: order.consumer,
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

export function isTransitionAllowed(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_ORDER_TRANSITIONS[from].includes(to);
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

        const pricing = computeEffectivePrice(
          product.unitPrice,
          product.discountPercent,
          product.discountEndsAt,
          now,
        );
        const unitPrice = pricing.effectiveUnitPrice;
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

async function applyOrderStatusTransition(params: {
  orderId: string;
  actorId: string;
  actorRole: 'ADMIN' | 'CONSUMER';
  targetStatus: OrderStatus;
  note?: string;
  locale: MailLocale;
}): Promise<OrderDto> {
  const { orderId, actorId, actorRole, targetStatus, note, locale } = params;

  const existing = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      orderNumber: true,
      consumerId: true,
      status: true,
      consumer: {
        select: {
          name: true,
          email: true,
        },
      },
      items: {
        orderBy: { productId: 'asc' },
        select: {
          productId: true,
          quantity: true,
        },
      },
    },
  });

  if (!existing) {
    throw AppError.notFound('Order not found');
  }

  if (actorRole === 'CONSUMER') {
    if (existing.consumerId !== actorId) {
      throw AppError.notFound('Order not found');
    }
    if (targetStatus !== OrderStatus.CANCELLED || existing.status !== OrderStatus.PENDING) {
      throw AppError.conflict(
        `Consumers can only cancel PENDING orders (current status: ${existing.status})`,
      );
    }
  } else if (!isTransitionAllowed(existing.status, targetStatus)) {
    throw AppError.conflict(
      `Invalid order status transition from ${existing.status} to ${targetStatus}`,
    );
  }

  const previousStatus = existing.status;

  const updatedOrder = await prisma.$transaction(async (tx) => {
    // Atomic conditional update ensures stock is restored at most once even under concurrent cancels
    const updated = await tx.order.updateMany({
      where: {
        id: existing.id,
        status: previousStatus,
      },
      data: {
        status: targetStatus,
      },
    });

    if (updated.count === 0) {
      throw AppError.conflict('Order status has already changed; transition is no longer valid');
    }

    if (targetStatus === OrderStatus.CANCELLED) {
      for (const item of existing.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: {
            stockQuantity: { increment: item.quantity },
          },
        });
      }
    }

    await tx.orderStatusHistory.create({
      data: {
        orderId: existing.id,
        fromStatus: previousStatus,
        toStatus: targetStatus,
        changedById: actorId,
        ...(note !== undefined ? { note } : {}),
      },
    });

    return tx.order.findUniqueOrThrow({
      where: { id: existing.id },
      include: ORDER_INCLUDE,
    });
  });

  if (targetStatus === OrderStatus.CANCELLED) {
    await invalidateCatalogCache();
  }

  await enqueue('order.statusChanged', {
    to: existing.consumer.email,
    locale,
    orderNumber: existing.orderNumber,
    recipientName: existing.consumer.name,
    previousStatus,
    newStatus: targetStatus,
    ...(note !== undefined ? { note } : {}),
  });

  return toOrderDto(updatedOrder);
}

export async function adminUpdateOrderStatus(
  orderId: string,
  adminId: string,
  input: UpdateOrderStatusInput,
  locale: MailLocale = 'en',
): Promise<OrderDto> {
  return applyOrderStatusTransition({
    orderId,
    actorId: adminId,
    actorRole: 'ADMIN',
    targetStatus: input.status,
    ...(input.note !== undefined ? { note: input.note } : {}),
    locale,
  });
}

export async function consumerCancelOrder(
  orderId: string,
  consumerId: string,
  input: CancelOrderInput,
  locale: MailLocale = 'en',
): Promise<OrderDto> {
  return applyOrderStatusTransition({
    orderId,
    actorId: consumerId,
    actorRole: 'CONSUMER',
    targetStatus: OrderStatus.CANCELLED,
    ...(input.note !== undefined ? { note: input.note } : {}),
    locale,
  });
}

export async function listOrdersForRole(
  userId: string,
  role: UserRole,
  query: ListOrdersQuery,
): Promise<PaginatedOrdersResult<OrderDto | AdminOrderDto | FarmerOrderDto>> {
  const skip = (query.page - 1) * query.limit;

  if (role === 'ADMIN') {
    const where: Prisma.OrderWhereInput = {
      ...(query.status !== undefined ? { status: query.status } : {}),
      ...(query.cityId !== undefined ? { cityId: query.cityId } : {}),
    };
    const [total, orders] = await Promise.all([
      prisma.order.count({ where }),
      prisma.order.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
        include: ADMIN_ORDER_INCLUDE,
      }),
    ]);

    return {
      items: orders.map(toAdminOrderDto),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
      },
    };
  }

  if (role === 'CONSUMER') {
    const where: Prisma.OrderWhereInput = {
      consumerId: userId,
      ...(query.status !== undefined ? { status: query.status } : {}),
    };
    const [total, orders] = await Promise.all([
      prisma.order.count({ where }),
      prisma.order.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
        include: ORDER_INCLUDE,
      }),
    ]);

    return {
      items: orders.map(toOrderDto),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
      },
    };
  }

  // FARMER: only orders containing at least one item belonging to this farmer,
  // exposing ONLY this farmer's items and NO consumer email or private address.
  const where: Prisma.OrderWhereInput = {
    items: { some: { farmerId: userId } },
    ...(query.status !== undefined ? { status: query.status } : {}),
  };

  const [total, orders] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: query.limit,
      select: {
        id: true,
        orderNumber: true,
        cityId: true,
        status: true,
        paymentMethod: true,
        createdAt: true,
        updatedAt: true,
        city: {
          select: {
            name: true,
            nameBn: true,
          },
        },
        items: {
          where: { farmerId: userId },
          orderBy: { createdAt: 'asc' },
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
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            fromStatus: true,
            toStatus: true,
            changedById: true,
            note: true,
            createdAt: true,
          },
        },
      },
    }),
  ]);

  const items: FarmerOrderDto[] = orders.map((order) => {
    let farmerSubtotal = new Prisma.Decimal(0);
    let farmerCommissionTotal = new Prisma.Decimal(0);
    for (const item of order.items) {
      farmerSubtotal = farmerSubtotal.add(item.lineTotal);
      farmerCommissionTotal = farmerCommissionTotal.add(item.commissionAmount);
    }
    const farmerNetEarnings = farmerSubtotal.sub(farmerCommissionTotal);

    return {
      id: order.id,
      orderNumber: order.orderNumber,
      cityId: order.cityId,
      cityName: order.city.name,
      cityNameBn: order.city.nameBn,
      status: order.status,
      paymentMethod: order.paymentMethod,
      items: order.items.map(mapOrderItem),
      farmerSubtotal: farmerSubtotal.toFixed(2),
      farmerCommissionTotal: farmerCommissionTotal.toFixed(2),
      farmerNetEarnings: farmerNetEarnings.toFixed(2),
      statusHistory: order.statusHistory,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    };
  });

  return {
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
    },
  };
}

export async function getOrderDetailForRole(
  orderId: string,
  userId: string,
  role: UserRole,
): Promise<OrderDto | AdminOrderDto | FarmerOrderDto> {
  if (role === 'ADMIN') {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: ADMIN_ORDER_INCLUDE,
    });
    if (!order) {
      throw AppError.notFound('Order not found');
    }
    return toAdminOrderDto(order);
  }

  if (role === 'CONSUMER') {
    const order = await prisma.order.findFirst({
      where: { id: orderId, consumerId: userId },
      include: ORDER_INCLUDE,
    });
    if (!order) {
      throw AppError.notFound('Order not found');
    }
    return toOrderDto(order);
  }

  const order = await prisma.order.findFirst({
    where: {
      id: orderId,
      items: { some: { farmerId: userId } },
    },
    select: {
      id: true,
      orderNumber: true,
      cityId: true,
      status: true,
      paymentMethod: true,
      createdAt: true,
      updatedAt: true,
      city: {
        select: {
          name: true,
          nameBn: true,
        },
      },
      items: {
        where: { farmerId: userId },
        orderBy: { createdAt: 'asc' },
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
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          fromStatus: true,
          toStatus: true,
          changedById: true,
          note: true,
          createdAt: true,
        },
      },
    },
  });

  if (!order) {
    throw AppError.notFound('Order not found');
  }

  let farmerSubtotal = new Prisma.Decimal(0);
  let farmerCommissionTotal = new Prisma.Decimal(0);
  for (const item of order.items) {
    farmerSubtotal = farmerSubtotal.add(item.lineTotal);
    farmerCommissionTotal = farmerCommissionTotal.add(item.commissionAmount);
  }
  const farmerNetEarnings = farmerSubtotal.sub(farmerCommissionTotal);

  return {
    id: order.id,
    orderNumber: order.orderNumber,
    cityId: order.cityId,
    cityName: order.city.name,
    cityNameBn: order.city.nameBn,
    status: order.status,
    paymentMethod: order.paymentMethod,
    items: order.items.map(mapOrderItem),
    farmerSubtotal: farmerSubtotal.toFixed(2),
    farmerCommissionTotal: farmerCommissionTotal.toFixed(2),
    farmerNetEarnings: farmerNetEarnings.toFixed(2),
    statusHistory: order.statusHistory,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}
