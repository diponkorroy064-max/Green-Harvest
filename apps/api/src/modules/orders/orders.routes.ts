import { Router, type Router as ExpressRouter } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createOrderController } from './orders.controller.js';
import { createOrderSchema } from './orders.schema.js';

export const ordersRouter: ExpressRouter = Router();

ordersRouter.post(
  '/',
  requireAuth,
  requireRole('CONSUMER'),
  validate({ body: createOrderSchema }),
  createOrderController,
);
