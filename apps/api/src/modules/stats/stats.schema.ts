import { z } from 'zod';

export const statsSummaryQuerySchema = z.object({}).strict();
export type StatsSummaryQuery = z.infer<typeof statsSummaryQuerySchema>;
