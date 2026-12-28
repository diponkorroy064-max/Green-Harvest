import { Router, type Router as ExpressRouter } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  adminUpdateOrderStatusController,
  consumerCancelOrderController,
  createOrderController,
  getOrderDetailController,
  listOrdersController,
} from './orders.controller.js';
import {
  cancelOrderSchema,
  createOrderSchema,
  listOrdersQuerySchema,
  orderIdParamsSchema,
  updateOrderStatusSchema,
} from './orders.schema.js';

export const ordersRouter: ExpressRouter = Router();

ordersRouter.post(
  '/',
  requireAuth,
  requireRole('CONSUMER'),
  validate({ body: createOrderSchema }),
  createOrderController,
);

ordersRouter.get(
  '/',
  requireAuth,
  validate({ query: listOrdersQuerySchema }),
  listOrdersController,
);

ordersRouter.get(
  '/:id',
  requireAuth,
  validate({ params: orderIdParamsSchema }),
  getOrderDetailController,
);

ordersRouter.patch(
  '/:id/status',
  requireAuth,
  requireRole('ADMIN'),
  validate({ params: orderIdParamsSchema, body: updateOrderStatusSchema }),
  adminUpdateOrderStatusController,
);

ordersRouter.patch(
  '/:id/cancel',
  requireAuth,
  requireRole('CONSUMER'),
  validate({ params: orderIdParamsSchema, body: cancelOrderSchema }),
  consumerCancelOrderController,
);
