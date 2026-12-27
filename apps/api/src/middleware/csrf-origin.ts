import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { AppError } from '../lib/app-error.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function extractOrigin(headerValue: string): string | null {
  try {
    return new URL(headerValue).origin;
  } catch {
    return null;
  }
}

export function verifyAllowedOrigin(req: Request, _res: Response, next: NextFunction): void {
  if (SAFE_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  const originHeader = req.get('origin');
  if (originHeader !== undefined) {
    if (!env.CORS_ORIGINS.includes(originHeader)) {
      next(AppError.forbidden('Origin not allowed'));
      return;
    }
    next();
    return;
  }

  const refererHeader = req.get('referer');
  if (refererHeader !== undefined) {
    const refererOrigin = extractOrigin(refererHeader);
    if (!refererOrigin || !env.CORS_ORIGINS.includes(refererOrigin)) {
      next(AppError.forbidden('Origin not allowed'));
      return;
    }
  }

  next();
}
