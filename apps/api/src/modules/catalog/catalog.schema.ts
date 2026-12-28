import { z } from 'zod';

export const catalogIdParamsSchema = z.object({
  id: z.string().trim().min(1, 'Product ID is required'),
});

export const catalogListQuerySchema = z.object({
  city: z.string().trim().min(1).optional(),
  category: z.string().trim().min(1).optional(),
  search: z.string().trim().min(1).max(100).optional(),
  sort: z.enum(['newest', 'price_asc', 'price_desc', 'freshness']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export type CatalogIdParams = z.infer<typeof catalogIdParamsSchema>;
export type CatalogListQuery = z.infer<typeof catalogListQuerySchema>;
