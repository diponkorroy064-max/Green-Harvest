import { Router, type Router as ExpressRouter } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  approveProfileController,
  createOwnProfileController,
  getOwnProfileController,
  listPendingProfilesController,
  rejectProfileController,
} from './farmers.controller.js';
import {
  createFarmerProfileSchema,
  farmerProfileIdParamsSchema,
  rejectFarmerProfileSchema,
} from './farmers.schema.js';

export const farmersRouter: ExpressRouter = Router();

farmersRouter.post(
  '/me',
  requireAuth,
  requireRole('FARMER'),
  validate({ body: createFarmerProfileSchema }),
  createOwnProfileController,
);

farmersRouter.get('/me', requireAuth, requireRole('FARMER'), getOwnProfileController);

farmersRouter.get('/pending', requireAuth, requireRole('ADMIN'), listPendingProfilesController);

farmersRouter.patch(
  '/:id/approve',
  requireAuth,
  requireRole('ADMIN'),
  validate({ params: farmerProfileIdParamsSchema }),
  approveProfileController,
);

farmersRouter.patch(
  '/:id/reject',
  requireAuth,
  requireRole('ADMIN'),
  validate({ params: farmerProfileIdParamsSchema, body: rejectFarmerProfileSchema }),
  rejectProfileController,
);
