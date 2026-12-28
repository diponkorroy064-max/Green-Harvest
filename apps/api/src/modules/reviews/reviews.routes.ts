import { Router, type Router as ExpressRouter } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createReviewController } from './reviews.controller.js';
import { createReviewSchema } from './reviews.schema.js';

export const reviewsRouter: ExpressRouter = Router();

reviewsRouter.post(
  '/',
  requireAuth,
  requireRole('CONSUMER'),
  validate({ body: createReviewSchema }),
  createReviewController,
);
