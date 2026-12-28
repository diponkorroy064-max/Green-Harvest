import { z } from 'zod';

const BD_PHONE_REGEX = /^(?:\+?880|0)(1[3-9]\d{8})$/;

export const bangladeshiPhoneSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s-]+/g, ''))
  .refine((value) => BD_PHONE_REGEX.test(value), {
    message: 'Phone must be a valid Bangladeshi mobile number (e.g. 01712345678 or +8801712345678)',
  })
  .transform((value) => {
    const match = BD_PHONE_REGEX.exec(value);
    return match?.[1] ? `+880${match[1]}` : value;
  });

export const addressIdParamsSchema = z.object({
  id: z.string().trim().min(1, 'Address ID is required'),
});

export const createAddressSchema = z.object({
  cityId: z.string().trim().min(1, 'City is required'),
  recipientName: z.string().trim().min(2, 'Recipient name must be at least 2 characters').max(120),
  phone: bangladeshiPhoneSchema,
  streetAddress: z.string().trim().min(3, 'Street address must be at least 3 characters').max(300),
  area: z.string().trim().min(2, 'Area must be at least 2 characters').max(120),
  isDefault: z.boolean().optional(),
});

export const updateAddressSchema = createAddressSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update an address',
  });

export type AddressIdParams = z.infer<typeof addressIdParamsSchema>;
export type CreateAddressInput = z.infer<typeof createAddressSchema>;
export type UpdateAddressInput = z.infer<typeof updateAddressSchema>;
