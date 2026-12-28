import type { Request, Response } from 'express';
import { AppError } from '../../lib/app-error.js';
import type { MailLocale } from '../../lib/mailer/index.js';
import type { CreateOrderInput } from './orders.schema.js';
import { createOrder } from './orders.service.js';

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
