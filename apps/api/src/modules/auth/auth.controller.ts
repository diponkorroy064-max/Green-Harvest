import type { Request, Response } from 'express';
import { AppError } from '../../lib/app-error.js';
import {
  clearAuthCookies,
  readCookie,
  REFRESH_COOKIE_NAME,
  setAuthCookies,
} from '../../lib/cookies.js';
import type { RequestOtpInput, VerifyOtpInput } from './auth.schema.js';
import {
  getCurrentUser,
  logoutSession,
  refreshSession,
  requestOtp,
  verifyOtp,
} from './auth.service.js';

export async function requestOtpController(req: Request, res: Response): Promise<void> {
  const input = req.validated?.body as RequestOtpInput;
  const result = await requestOtp(input);
  res.status(200).json(result);
}

export async function verifyOtpController(req: Request, res: Response): Promise<void> {
  const input = req.validated?.body as VerifyOtpInput;
  const result = await verifyOtp(input);
  setAuthCookies(res, result.tokens);
  res.status(result.isNewUser ? 201 : 200).json({
    user: result.user,
    isNewUser: result.isNewUser,
  });
}

export async function refreshController(req: Request, res: Response): Promise<void> {
  const refreshToken = readCookie(req, REFRESH_COOKIE_NAME);
  if (!refreshToken) {
    clearAuthCookies(res);
    throw AppError.unauthorized('Refresh token is missing');
  }

  try {
    const result = await refreshSession(refreshToken);
    setAuthCookies(res, result.tokens);
    res.status(200).json({ user: result.user });
  } catch (err: unknown) {
    clearAuthCookies(res);
    throw err;
  }
}

export async function logoutController(req: Request, res: Response): Promise<void> {
  const refreshToken = readCookie(req, REFRESH_COOKIE_NAME);
  await logoutSession(refreshToken);
  clearAuthCookies(res);
  res.status(200).json({ message: 'Logged out successfully' });
}

export async function meController(req: Request, res: Response): Promise<void> {
  if (!req.auth) {
    throw AppError.unauthorized('Authentication required');
  }

  const user = await getCurrentUser(req.auth.userId);
  res.status(200).json({ user });
}
