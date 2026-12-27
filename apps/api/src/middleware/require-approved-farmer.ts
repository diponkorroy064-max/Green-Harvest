import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { AppError } from '../lib/app-error.js';
import { isApprovedFarmer } from '../modules/farmers/farmers.service.js';

export const requireApprovedFarmer: RequestHandler = async (
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  if (!req.auth) {
    next(AppError.unauthorized('Authentication required'));
    return;
  }

  if (req.auth.role !== 'FARMER') {
    next(AppError.forbidden('Only approved farmers can perform this action'));
    return;
  }

  try {
    const approved = await isApprovedFarmer(req.auth.userId);
    if (!approved) {
      next(AppError.forbidden('Farmer profile must be approved before accessing this resource'));
      return;
    }

    next();
  } catch (err: unknown) {
    next(err);
  }
};
