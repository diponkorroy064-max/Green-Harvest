import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { UserRole } from '../generated/prisma/client.js';
import { AppError } from '../lib/app-error.js';
import { ACCESS_COOKIE_NAME, readCookie } from '../lib/cookies.js';
import { verifyAccessToken } from '../lib/jwt.js';

export const requireAuth: RequestHandler = async (
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  const token = readCookie(req, ACCESS_COOKIE_NAME);
  if (!token) {
    next(AppError.unauthorized('Authentication required'));
    return;
  }

  try {
    const payload = await verifyAccessToken(token);
    req.auth = {
      userId: payload.userId,
      email: payload.email,
      role: payload.role,
    };
    next();
  } catch {
    next(AppError.unauthorized('Invalid or expired access token'));
  }
};

export function requireRole(...allowedRoles: readonly UserRole[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(AppError.unauthorized('Authentication required'));
      return;
    }

    if (!allowedRoles.includes(req.auth.role)) {
      next(AppError.forbidden('You do not have permission to perform this action'));
      return;
    }

    next();
  };
}
