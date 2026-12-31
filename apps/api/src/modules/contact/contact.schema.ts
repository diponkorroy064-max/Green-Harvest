import { z } from 'zod';

const optionalPhoneSchema = z.preprocess((value) => {
  if (typeof value === 'string' && value.trim() === '') {
    return undefined;
  }
  return value;
}, z.string().trim().min(6, 'Phone number must be at least 6 characters').max(25, 'Phone number cannot exceed 25 characters').optional());

export const createContactMessageSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name cannot exceed 100 characters'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Please provide a valid email address')
    .max(254, 'Email cannot exceed 254 characters'),
  phone: optionalPhoneSchema,
  subject: z
    .string()
    .trim()
    .min(3, 'Subject must be at least 3 characters')
    .max(150, 'Subject cannot exceed 150 characters'),
  message: z
    .string()
    .trim()
    .min(10, 'Message must be at least 10 characters')
    .max(2000, 'Message cannot exceed 2000 characters'),
  // Honeypot field: real users leave this blank; bots that fill it are silently dropped.
  website: z.string().max(200).optional(),
});

export type CreateContactMessageInput = z.infer<typeof createContactMessageSchema>;

export const contactMessageIdParamsSchema = z.object({
  id: z.string().trim().min(1, 'Contact message ID is required'),
});

export const listContactMessagesQuerySchema = z.object({
  status: z.enum(['NEW', 'RESOLVED']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export type ContactMessageIdParams = z.infer<typeof contactMessageIdParamsSchema>;
export type ListContactMessagesQuery = z.infer<typeof listContactMessagesQuerySchema>;
