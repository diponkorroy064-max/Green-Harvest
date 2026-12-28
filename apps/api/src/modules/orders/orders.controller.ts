import type { Request, Response } from 'express';
import { AppError } from '../../lib/app-error.js';
import type { MailLocale } from '../../lib/mailer/index.js';
import type {
  CancelOrderInput,
  CreateOrderInput,
  ListOrdersQuery,
  OrderIdParams,
  UpdateOrderStatusInput,
} from './orders.schema.js';
import {
  adminUpdateOrderStatus,
  consumerCancelOrder,
  createOrder,
  getOrderDetailForRole,
  listOrdersForRole,
} from './orders.service.js';

function resolveMailLocale(req: Request): MailLocale {
  const acceptLang = req.get('accept-language')?.toLowerCase() ?? '';
  return acceptLang.startsWith('bn') ? 'bn' : 'en';
}

export async function createOrderController(req: Request, res: Response): Promise<void> {
  if (!req.auth) {
    throw AppError.unauthorized('Authentication required');
  }

  const idempotencyKey = req.get('idempotency-key')?.trim();
  if (!idempotencyKey || idempotencyKey.length < 8 || idempotencyKey.length > 128) {
    throw AppError.badRequest('Idempotency-Key header (8-128 characters) is required');
  }

  const input = req.validated?.body as CreateOrderInput;
  const locale = resolveMailLocale(req);

  const result = await createOrder(req.auth.userId, idempotencyKey, input, locale);
  res.status(result.idempotentReplay ? 200 : 201).json({ order: result.order });
}

export async function listOrdersController(req: Request, res: Response): Promise<void> {
  if (!req.auth) {
    throw AppError.unauthorized('Authentication required');
  }

  const query = req.validated?.query as ListOrdersQuery;
  const result = await listOrdersForRole(req.auth.userId, req.auth.role, query);
  res.status(200).json(result);
}

export async function getOrderDetailController(req: Request, res: Response): Promise<void> {
  if (!req.auth) {
    throw AppError.unauthorized('Authentication required');
  }

  const { id } = req.validated?.params as OrderIdParams;
  const order = await getOrderDetailForRole(id, req.auth.userId, req.auth.role);
  res.status(200).json({ order });
}

export async function adminUpdateOrderStatusController(req: Request, res: Response): Promise<void> {
  if (!req.auth) {
    throw AppError.unauthorized('Authentication required');
  }

  const { id } = req.validated?.params as OrderIdParams;
  const input = req.validated?.body as UpdateOrderStatusInput;
  const locale = resolveMailLocale(req);

  const order = await adminUpdateOrderStatus(id, req.auth.userId, input, locale);
  res.status(200).json({ order });
}

export async function consumerCancelOrderController(req: Request, res: Response): Promise<void> {
  if (!req.auth) {
    throw AppError.unauthorized('Authentication required');
  }

  const { id } = req.validated?.params as OrderIdParams;
  const input = (req.validated?.body as CancelOrderInput | undefined) ?? {};
  const locale = resolveMailLocale(req);

  const order = await consumerCancelOrder(id, req.auth.userId, input, locale);
  res.status(200).json({ order });
}
