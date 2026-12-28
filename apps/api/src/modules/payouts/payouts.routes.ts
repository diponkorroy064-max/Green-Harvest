import { Router, type Router as ExpressRouter } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  createPayoutController,
  getFarmerEarningsController,
  listPayoutsController,
  markPayoutPaidController,
} from './payouts.controller.js';
import {
  createPayoutSchema,
  listPayoutsQuerySchema,
  markPayoutPaidSchema,
  payoutIdParamsSchema,
} from './payouts.schema.js';

export const payoutsRouter: ExpressRouter = Router();

payoutsRouter.get('/mine', requireAuth, requireRole('FARMER'), getFarmerEarningsController);

payoutsRouter.get(
  '/',
  requireAuth,
  requireRole('ADMIN'),
  validate({ query: listPayoutsQuerySchema }),
  listPayoutsController,
);

payoutsRouter.post(
  '/',
  requireAuth,
  requireRole('ADMIN'),
  validate({ body: createPayoutSchema }),
  createPayoutController,
);

payoutsRouter.patch(
  '/:id/mark-paid',
  requireAuth,
  requireRole('ADMIN'),
  validate({ params: payoutIdParamsSchema, body: markPayoutPaidSchema }),
  markPayoutPaidController,
);
