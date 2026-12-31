import { Router, type Request, type Router as ExpressRouter } from 'express';
import { UserRole } from '../../generated/prisma/client.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { createRedisRateLimiter } from '../../middleware/rate-limit.js';
import { validate } from '../../middleware/validate.js';
import {
  getContactMessageByIdController,
  listContactMessagesController,
  resolveContactMessageController,
  submitContactMessageController,
} from './contact.controller.js';
import {
  contactMessageIdParamsSchema,
  createContactMessageSchema,
  listContactMessagesQuerySchema,
} from './contact.schema.js';

function getIpRateLimitKey(req: Request): string {
  return req.ip || 'unknown';
}

const contactIpLimiter = createRedisRateLimiter({
  prefix: 'contact:submit:ip',
  windowSeconds: 15 * 60,
  maxRequests: 5,
  keyGenerator: getIpRateLimitKey,
  message: 'Too many contact requests from this IP. Please try again later.',
});

export const contactRouter: ExpressRouter = Router();

// Public contact form submission
contactRouter.post(
  '/',
  contactIpLimiter,
  validate({ body: createContactMessageSchema }),
  submitContactMessageController,
);

// Admin-only contact message management
contactRouter.get(
  '/',
  requireAuth,
  requireRole(UserRole.ADMIN),
  validate({ query: listContactMessagesQuerySchema }),
  listContactMessagesController,
);

contactRouter.get(
  '/:id',
  requireAuth,
  requireRole(UserRole.ADMIN),
  validate({ params: contactMessageIdParamsSchema }),
  getContactMessageByIdController,
);

contactRouter.patch(
  '/:id/resolve',
  requireAuth,
  requireRole(UserRole.ADMIN),
  validate({ params: contactMessageIdParamsSchema }),
  resolveContactMessageController,
);
