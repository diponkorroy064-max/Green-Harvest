import { z } from 'zod';

export const cityIdParamsSchema = z.object({
  id: z.string().trim().min(1, 'City ID is required'),
});

export const createCitySchema = z.object({
  name: z.string().trim().min(2, 'City name must be at least 2 characters').max(100),
  nameBn: z.string().trim().min(1, 'Bangla name is required').max(100),
  deliveryFee: z.coerce
    .number()
    .min(0, 'Delivery fee must be non-negative')
    .max(99_999_999.99, 'Delivery fee exceeds maximum allowed value'),
  isActive: z.boolean().optional(),
});

export const updateCitySchema = createCitySchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update a city',
  });

export type CityIdParams = z.infer<typeof cityIdParamsSchema>;
export type CreateCityInput = z.infer<typeof createCitySchema>;
export type UpdateCityInput = z.infer<typeof updateCitySchema>;
