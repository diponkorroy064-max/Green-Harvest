import { z } from 'zod';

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

export type OrderItemInput = z.infer<typeof orderItemInputSchema>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
