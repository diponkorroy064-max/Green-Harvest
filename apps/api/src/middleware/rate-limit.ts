import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { AppError } from '../lib/app-error.js';
import { redis } from '../lib/redis.js';

export interface RedisRateLimitOptions {
  prefix: string;
  windowSeconds: number;
  maxRequests: number;
  keyGenerator: (req: Request) => string | undefined;
  message?: string;
}

export function createRedisRateLimiter(options: RedisRateLimitOptions): RequestHandler {
  const {
    prefix,
    windowSeconds,
    maxRequests,
    keyGenerator,
    message = 'Too many requests. Please try again later.',
  } = options;

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const rawKey = keyGenerator(req);
    if (!rawKey) {
      next();
      return;
    }

    const redisKey = `ratelimit:${prefix}:${rawKey}`;

    try {
      const count = await redis.incr(redisKey);
      if (count === 1) {
        await redis.expire(redisKey, windowSeconds);
      }

      const ttl = await redis.ttl(redisKey);
      const retryAfterSeconds = ttl > 0 ? ttl : windowSeconds;

      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequests - count)));

      if (count > maxRequests) {
        res.setHeader('Retry-After', String(retryAfterSeconds));
        next(new AppError(429, 'RATE_LIMIT_EXCEEDED', message, { retryAfterSeconds }));
        return;
      }

      next();
    } catch (err: unknown) {
      next(err);
    }
  };
}
