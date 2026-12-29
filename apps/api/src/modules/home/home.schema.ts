import { z } from 'zod';

export const homeQuerySchema = z.object({
  city: z.string().trim().min(1).optional(),
});

export type HomeQuery = z.infer<typeof homeQuerySchema>;
