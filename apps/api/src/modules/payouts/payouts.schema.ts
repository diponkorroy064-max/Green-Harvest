import { z } from 'zod';

export const payoutIdParamsSchema = z.object({
  id: z.string().trim().min(1, 'Payout ID is required'),
});

export const createPayoutSchema = z
  .object({
    farmerId: z.string().trim().min(1, 'Farmer ID is required'),
    reference: z.string().trim().max(200).optional(),
    markAsPaid: z.boolean().optional().default(false),
  })
  .strict();

export const markPayoutPaidSchema = z
  .object({
    reference: z.string().trim().min(1).max(200).optional(),
  })
  .strict()
  .optional()
  .default({});

export const listPayoutsQuerySchema = z.object({
  farmerId: z.string().trim().min(1).optional(),
  status: z.enum(['PENDING', 'PAID']).optional(),
});

export type PayoutIdParams = z.infer<typeof payoutIdParamsSchema>;
export type CreatePayoutInput = z.infer<typeof createPayoutSchema>;
export type MarkPayoutPaidInput = z.infer<typeof markPayoutPaidSchema>;
export type ListPayoutsQuery = z.infer<typeof listPayoutsQuerySchema>;
