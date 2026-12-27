import { z } from 'zod';

export const registerableRoleSchema = z.enum(['FARMER', 'CONSUMER']);

export const requestOtpSchema = z.object({
  email: z
    .string()
    .trim()
    .email('Valid email address is required')
    .transform((value) => value.toLowerCase()),
  locale: z.enum(['en', 'bn']).default('en'),
});

export const verifyOtpSchema = z.object({
  email: z
    .string()
    .trim()
    .email('Valid email address is required')
    .transform((value) => value.toLowerCase()),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'OTP must be a 6-digit numeric code'),
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100).optional(),
  role: registerableRoleSchema.optional(),
  phone: z.string().trim().min(6).max(20).optional(),
});

export type RegisterableRole = z.infer<typeof registerableRoleSchema>;
export type RequestOtpInput = z.infer<typeof requestOtpSchema>;
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;
