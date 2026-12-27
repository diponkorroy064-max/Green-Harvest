import { Router, type Request, type Router as ExpressRouter } from 'express';
import { createRedisRateLimiter } from '../../middleware/rate-limit.js';
import { validate } from '../../middleware/validate.js';
import { requestOtpController, verifyOtpController } from './auth.controller.js';
import { requestOtpSchema, verifyOtpSchema } from './auth.schema.js';

function getEmailRateLimitKey(req: Request): string | undefined {
  const body = req.validated?.body;
  if (
    typeof body === 'object' &&
    body !== null &&
    'email' in body &&
    typeof (body as { email: unknown }).email === 'string'
  ) {
    return (body as { email: string }).email;
  }
  return undefined;
}

function getIpRateLimitKey(req: Request): string {
  return req.ip || 'unknown';
}

const requestOtpIpLimiter = createRedisRateLimiter({
  prefix: 'auth:request-otp:ip',
  windowSeconds: 15 * 60,
  maxRequests: 20,
  keyGenerator: getIpRateLimitKey,
  message: 'Too many OTP requests from this IP. Please try again later.',
});

const requestOtpEmailLimiter = createRedisRateLimiter({
  prefix: 'auth:request-otp:email',
  windowSeconds: 15 * 60,
  maxRequests: 5,
  keyGenerator: getEmailRateLimitKey,
  message: 'Too many OTP requests for this email. Please try again later.',
});

const verifyOtpIpLimiter = createRedisRateLimiter({
  prefix: 'auth:verify-otp:ip',
  windowSeconds: 15 * 60,
  maxRequests: 30,
  keyGenerator: getIpRateLimitKey,
  message: 'Too many verification attempts from this IP. Please try again later.',
});

const verifyOtpEmailLimiter = createRedisRateLimiter({
  prefix: 'auth:verify-otp:email',
  windowSeconds: 15 * 60,
  maxRequests: 10,
  keyGenerator: getEmailRateLimitKey,
  message: 'Too many verification attempts for this email. Please try again later.',
});

export const authRouter: ExpressRouter = Router();

authRouter.post(
  '/request-otp',
  requestOtpIpLimiter,
  validate({ body: requestOtpSchema }),
  requestOtpEmailLimiter,
  requestOtpController,
);

authRouter.post(
  '/verify-otp',
  verifyOtpIpLimiter,
  validate({ body: verifyOtpSchema }),
  verifyOtpEmailLimiter,
  verifyOtpController,
);
