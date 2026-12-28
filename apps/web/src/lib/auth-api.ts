import type { AppLocale } from '@/i18n/routing';
import { apiFetch } from './api-client';

export type UserRole = 'FARMER' | 'CONSUMER' | 'ADMIN';
export type RegisterableRole = 'FARMER' | 'CONSUMER';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  isActive: boolean;
}

export interface RequestOtpResponse {
  message: string;
  expiresInSeconds: number;
  cooldownSeconds: number;
}

export interface VerifyOtpResponse {
  user: AuthUser;
  isNewUser: boolean;
}

export interface MeResponse {
  user: AuthUser;
}

export function getDashboardPathForRole(role: UserRole): string {
  switch (role) {
    case 'ADMIN':
      return '/admin';
    case 'FARMER':
      return '/farmer';
    case 'CONSUMER':
      return '/consumer';
  }
}

export async function requestOtp(input: {
  email: string;
  locale: AppLocale;
}): Promise<RequestOtpResponse> {
  return apiFetch<RequestOtpResponse>('/api/auth/request-otp', {
    method: 'POST',
    body: input,
    skipAuthRefresh: true,
  });
}

export async function verifyOtp(input: {
  email: string;
  code: string;
  name?: string;
  role?: RegisterableRole;
}): Promise<VerifyOtpResponse> {
  return apiFetch<VerifyOtpResponse>('/api/auth/verify-otp', {
    method: 'POST',
    body: input,
    skipAuthRefresh: true,
  });
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  const data = await apiFetch<MeResponse>('/api/auth/me', {
    method: 'GET',
  });
  return data.user;
}

export async function logoutUser(): Promise<void> {
  await apiFetch<{ message: string }>('/api/auth/logout', {
    method: 'POST',
    skipAuthRefresh: true,
  });
}
