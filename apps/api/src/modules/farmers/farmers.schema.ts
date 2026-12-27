import { z } from 'zod';

export const farmerProfileIdParamsSchema = z.object({
  id: z.string().trim().min(1, 'Farmer profile ID is required'),
});

export const createFarmerProfileSchema = z.object({
  farmName: z.string().trim().min(2, 'Farm name must be at least 2 characters').max(120),
  bio: z.string().trim().max(1000).optional(),
  district: z.string().trim().min(2, 'District is required').max(100),
  payoutAccountDetails: z.string().trim().max(255).optional(),
});

export const rejectFarmerProfileSchema = z.object({
  reason: z.string().trim().min(3, 'Rejection reason must be at least 3 characters').max(500),
});

export type FarmerProfileIdParams = z.infer<typeof farmerProfileIdParamsSchema>;
export type CreateFarmerProfileInput = z.infer<typeof createFarmerProfileSchema>;
export type RejectFarmerProfileInput = z.infer<typeof rejectFarmerProfileSchema>;
