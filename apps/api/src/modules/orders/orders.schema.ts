import { z } from 'zod';

export const orderIdParamsSchema = z.object({
  id: z.string().trim().min(1, 'Order ID is required'),
});

export const orderItemInputSchema = z
  .object({
    productId: z.string().trim().min(1, 'Product ID is required'),
    quantity: z.coerce
      .number()
      .positive('Quantity must be greater than 0')
      .max(9_999_999.999, 'Quantity exceeds maximum allowed value'),
  })
  .strict();

export const createOrderSchema = z
  .object({
    addressId: z.string().trim().min(1, 'Address ID is required'),
    items: z
      .array(orderItemInputSchema)
      .min(1, 'At least one order item is required')
      .max(50, 'An order can contain at most 50 items'),
  })
  .strict();

export const updateOrderStatusSchema = z
  .object({
    status: z.enum(['PENDING', 'CONFIRMED', 'COLLECTED', 'DELIVERED', 'CANCELLED']),
    note: z.string().trim().max(500).optional(),
  })
  .strict();

export const cancelOrderSchema = z
  .object({
    note: z.string().trim().max(500).optional(),
  })
  .strict()
  .optional()
  .default({});

export const listOrdersQuerySchema = z.object({
  status: z.enum(['PENDING', 'CONFIRMED', 'COLLECTED', 'DELIVERED', 'CANCELLED']).optional(),
  cityId: z.string().trim().min(1).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type OrderIdParams = z.infer<typeof orderIdParamsSchema>;
export type OrderItemInput = z.infer<typeof orderItemInputSchema>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;
export type CancelOrderInput = z.infer<typeof cancelOrderSchema>;
export type ListOrdersQuery = z.infer<typeof listOrdersQuerySchema>;
