'use client';

import { useTranslations } from 'next-intl';
import { useEffect, type ReactNode } from 'react';
import { LoadingState } from '@/components/ui';
import { useRouter } from '@/i18n/navigation';
import { getDashboardPathForRole, type UserRole } from '@/lib/auth-api';
import { useAuth } from './auth-provider';

export interface RoleGuardProps {
  allowedRoles: readonly UserRole[];
  children: ReactNode;
}

export function RoleGuard({ allowedRoles, children }: RoleGuardProps) {
  const tCommon = useTranslations('Common');
  const { user, status } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.replace('/login');
      return;
    }

    if (status === 'authenticated' && user && !allowedRoles.includes(user.role)) {
      router.replace(getDashboardPathForRole(user.role));
    }
  }, [status, user, allowedRoles, router]);

  if (status === 'loading') {
    return <LoadingState label={tCommon('loading')} />;
  }

  if (status !== 'authenticated' || !user || !allowedRoles.includes(user.role)) {
    return <LoadingState label={tCommon('loading')} />;
  }

  return <>{children}</>;
}
