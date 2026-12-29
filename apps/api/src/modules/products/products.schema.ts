import { z } from 'zod';

export const productIdParamsSchema = z.object({
  id: z.string().trim().min(1, 'Product ID is required'),
});

export const productImageParamsSchema = z.object({
  id: z.string().trim().min(1, 'Product ID is required'),
  imageId: z.string().trim().min(1, 'Image ID is required'),
});

export const createProductSchema = z.object({
  categoryId: z.string().trim().min(1, 'Category is required'),
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(160),
  titleBn: z.string().trim().min(1, 'Bangla title is required').max(160),
  description: z.string().trim().min(2, 'Description is required').max(2000),
  descriptionBn: z.string().trim().min(1, 'Bangla description is required').max(2000),
  unitPrice: z.coerce
    .number()
    .min(0, 'Price must be non-negative')
    .max(99_999_999.99, 'Price exceeds maximum allowed value'),
  unit: z.string().trim().min(1, 'Unit is required').max(32),
  stockQuantity: z.coerce
    .number()
    .min(0, 'Stock quantity must be non-negative')
    .max(9_999_999.999, 'Stock quantity exceeds maximum allowed value'),
  grade: z.string().trim().min(1, 'Grade is required').max(40),
  harvestDate: z.coerce.date(),
  shelfLifeDays: z.coerce
    .number()
    .int('Shelf life days must be a whole number')
    .min(1, 'Shelf life must be at least 1 day')
    .max(3650, 'Shelf life cannot exceed 3650 days'),
  cityIds: z
    .array(z.string().trim().min(1))
    .min(1, 'At least one sale city is required')
    .transform((ids) => [...new Set(ids)]),
});

export const updateProductSchema = createProductSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update a product',
  });

export const listOwnProductsQuerySchema = z.object({
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'ARCHIVED']).optional(),
});

export const rejectProductSchema = z.object({
  reason: z.string().trim().min(3, 'Rejection reason must be at least 3 characters').max(500),
});

export const setProductDiscountSchema = z
  .object({
    discountPercent: z.coerce
      .number()
      .int('Discount percent must be a whole number')
      .min(1, 'Discount must be between 1% and 50%')
      .max(50, 'Discount must be between 1% and 50%')
      .nullable(),
    discountEndsAt: z.coerce.date().nullable().optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.discountPercent === null) {
      return;
    }
    if (!data.discountEndsAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['discountEndsAt'],
        message: 'Discount end date is required when setting a discount',
      });
      return;
    }
    if (data.discountEndsAt.getTime() <= Date.now()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['discountEndsAt'],
        message: 'Discount end date must be in the future',
      });
    }
  });

export const toggleProductFeaturedSchema = z
  .object({
    isFeatured: z.boolean(),
  })
  .strict();

export type ProductIdParams = z.infer<typeof productIdParamsSchema>;
export type ProductImageParams = z.infer<typeof productImageParamsSchema>;
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type ListOwnProductsQuery = z.infer<typeof listOwnProductsQuerySchema>;
export type RejectProductInput = z.infer<typeof rejectProductSchema>;
export type SetProductDiscountInput = z.infer<typeof setProductDiscountSchema>;
export type ToggleProductFeaturedInput = z.infer<typeof toggleProductFeaturedSchema>;
