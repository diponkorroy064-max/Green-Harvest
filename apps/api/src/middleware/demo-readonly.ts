import type { NextFunction, Request, Response } from 'express';
import { isDemoAdminEmail } from '../config/demo.js';
import { AppError } from '../lib/app-error.js';
import { ACCESS_COOKIE_NAME, readCookie } from '../lib/cookies.js';
import { verifyAccessToken } from '../lib/jwt.js';

const READ_ONLY_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export async function blockDemoAdminWrites(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  if (READ_ONLY_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  if (req.path.startsWith('/api/auth/')) {
    next();
    return;
  }

  const token = readCookie(req, ACCESS_COOKIE_NAME);
  if (!token) {
    next();
    return;
  }

  try {
    const payload = await verifyAccessToken(token);
    if (isDemoAdminEmail(payload.email)) {
      next(AppError.forbidden('Demo admin account is read-only'));
      return;
    }
  } catch {
    // Let downstream auth middleware handle invalid/expired tokens if the route requires auth.
  }

  next();
}
