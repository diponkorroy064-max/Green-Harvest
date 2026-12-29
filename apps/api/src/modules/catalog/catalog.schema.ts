import { z } from 'zod';

export const catalogIdParamsSchema = z.object({
  id: z.string().trim().min(1, 'Product ID is required'),
});

function parseCategoryList(value: unknown): string[] | undefined {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  const rawItems = Array.isArray(value) ? value : [value];
  const parsed: string[] = [];
  for (const item of rawItems) {
    if (typeof item !== 'string') continue;
    for (const part of item.split(',')) {
      const trimmed = part.trim();
      if (trimmed.length > 0) {
        parsed.push(trimmed);
      }
    }
  }
  return parsed.length > 0 ? [...new Set(parsed)] : undefined;
}

const optionalBooleanQuerySchema = z.preprocess((value) => {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  if (typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase();
    if (lower === 'true' || lower === '1') return true;
    if (lower === 'false' || lower === '0') return false;
  }
  return value;
}, z.boolean().optional());

const optionalCategoryArraySchema = z.preprocess(
  parseCategoryList,
  z.array(z.string().trim().min(1)).max(20).optional(),
);

export const catalogListQuerySchema = z
  .object({
    city: z.string().trim().min(1).optional(),
    category: optionalCategoryArraySchema,
    categories: optionalCategoryArraySchema,
    minPrice: z.coerce.number().min(0, 'minPrice must be non-negative').optional(),
    maxPrice: z.coerce.number().min(0, 'maxPrice must be non-negative').optional(),
    grade: z.string().trim().min(1).max(40).optional(),
    onSale: optionalBooleanQuerySchema,
    harvestedWithinDays: z.coerce
      .number()
      .int('harvestedWithinDays must be a whole number')
      .min(1, 'harvestedWithinDays must be at least 1')
      .max(365, 'harvestedWithinDays cannot exceed 365')
      .optional(),
    search: z.string().trim().min(1).max(100).optional(),
    sort: z.enum(['newest', 'price_asc', 'price_desc', 'freshness']).default('newest'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(12),
  })
  .superRefine((data, ctx) => {
    if (
      data.minPrice !== undefined &&
      data.maxPrice !== undefined &&
      data.minPrice > data.maxPrice
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['minPrice'],
        message: 'minPrice cannot be greater than maxPrice',
      });
    }
  });

export const catalogRefreshBodySchema = z.object({
  productIds: z.array(z.string().trim().min(1)).min(1).max(50),
});

export type CatalogIdParams = z.infer<typeof catalogIdParamsSchema>;
export type CatalogListQuery = z.infer<typeof catalogListQuerySchema>;
export type CatalogRefreshBody = z.infer<typeof catalogRefreshBodySchema>;
