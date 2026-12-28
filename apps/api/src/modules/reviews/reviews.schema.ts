import { z } from 'zod';

export const createReviewSchema = z
  .object({
    orderItemId: z.string().trim().min(1, 'Order item ID is required'),
    rating: z.coerce
      .number()
      .int('Rating must be a whole number between 1 and 5')
      .min(1, 'Rating must be at least 1')
      .max(5, 'Rating must be at most 5'),
    comment: z.string().trim().max(1000).optional(),
  })
  .strict();

export type CreateReviewInput = z.infer<typeof createReviewSchema>;
