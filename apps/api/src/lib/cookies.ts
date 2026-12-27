import type { CookieOptions, Request, Response } from 'express';
import { env } from '../config/env.js';
import { ACCESS_TOKEN_TTL_SECONDS, REFRESH_TOKEN_TTL_SECONDS } from './jwt.js';

export const ACCESS_COOKIE_NAME = 'gh_access_token';
export const REFRESH_COOKIE_NAME = 'gh_refresh_token';

function getBaseCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
  };
}

export function setAuthCookies(
  res: Response,
  tokens: { accessToken: string; refreshToken: string },
): void {
  const base = getBaseCookieOptions();

  res.cookie(ACCESS_COOKIE_NAME, tokens.accessToken, {
    ...base,
    path: '/',
    maxAge: ACCESS_TOKEN_TTL_SECONDS * 1000,
  });

  res.cookie(REFRESH_COOKIE_NAME, tokens.refreshToken, {
    ...base,
    path: '/api/auth',
    maxAge: REFRESH_TOKEN_TTL_SECONDS * 1000,
  });
}

export function clearAuthCookies(res: Response): void {
  const base = getBaseCookieOptions();

  res.clearCookie(ACCESS_COOKIE_NAME, {
    ...base,
    path: '/',
  });

  res.clearCookie(REFRESH_COOKIE_NAME, {
    ...base,
    path: '/api/auth',
  });
}

export function readCookie(req: Request, name: string): string | undefined {
  const cookies: unknown = req.cookies;
  if (typeof cookies !== 'object' || cookies === null) {
    return undefined;
  }
  const value: unknown = (cookies as Record<string, unknown>)[name];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}
