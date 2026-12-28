import { OrderStatus, Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/app-error.js';
import { prisma } from '../../lib/prisma.js';
import { invalidateCatalogCache } from '../catalog/catalog.service.js';
import type { CreateReviewInput } from './reviews.schema.js';

export interface ReviewDto {
  id: string;
  orderItemId: string;
  productId: string;
  consumerId: string;
  consumerName: string;
  rating: number;
  comment: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export async function createReview(
  consumerId: string,
  input: CreateReviewInput,
): Promise<ReviewDto> {
  const orderItem = await prisma.orderItem.findUnique({
    where: { id: input.orderItemId },
    select: {
      id: true,
      productId: true,
      order: {
        select: {
          consumerId: true,
          status: true,
        },
      },
      review: {
        select: {
          id: true,
        },
      },
    },
  });

  if (!orderItem || orderItem.order.consumerId !== consumerId) {
    throw AppError.notFound('Order item not found');
  }

  if (orderItem.order.status !== OrderStatus.DELIVERED) {
    throw AppError.conflict('Only delivered order items can be reviewed');
  }

  if (orderItem.review) {
    throw AppError.conflict('This order item has already been reviewed');
  }

  try {
    const created = await prisma.review.create({
      data: {
        orderItemId: orderItem.id,
        productId: orderItem.productId,
        consumerId,
        rating: input.rating,
        ...(input.comment !== undefined ? { comment: input.comment } : {}),
      },
      select: {
        id: true,
        orderItemId: true,
        productId: true,
        consumerId: true,
        rating: true,
        comment: true,
        createdAt: true,
        updatedAt: true,
        consumer: {
          select: {
            name: true,
          },
        },
      },
    });

    await invalidateCatalogCache();

    return {
      id: created.id,
      orderItemId: created.orderItemId,
      productId: created.productId,
      consumerId: created.consumerId,
      consumerName: created.consumer.name,
      rating: created.rating,
      comment: created.comment,
      createdAt: created.createdAt,
      updatedAt: created.updatedAt,
    };
  } catch (err: unknown) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw AppError.conflict('This order item has already been reviewed');
    }
    throw err;
  }
}
