'use client';

import { useTranslations } from 'next-intl';
import { useAuth } from '@/components/auth/auth-provider';
import { RoleGuard } from '@/components/auth/role-guard';
import { Badge, Card, CardDescription, CardHeader, CardTitle } from '@/components/ui';
import type { UserRole } from '@/lib/auth-api';

export interface RoleDashboardShellProps {
  role: UserRole;
  titleKey: 'consumerTitle' | 'farmerTitle' | 'adminTitle';
  subtitleKey: 'consumerSubtitle' | 'farmerSubtitle' | 'adminSubtitle';
}

function DashboardInner({ role, titleKey, subtitleKey }: RoleDashboardShellProps) {
  const tDash = useTranslations('Dashboard');
  const tCommon = useTranslations('Common');
  const { user } = useAuth();

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="brand">{tCommon(`roles.${role}`)}</Badge>
          </div>
          <CardTitle className="mt-2 text-2xl">{tDash(titleKey)}</CardTitle>
          {user ? (
            <p className="text-sm font-medium text-brand-800">
              {tDash('welcome', { name: user.name })}
            </p>
          ) : null}
          <CardDescription>{tDash(subtitleKey)}</CardDescription>
        </CardHeader>
      </Card>
    </main>
  );
}

export function RoleDashboardShell(props: RoleDashboardShellProps) {
  return (
    <RoleGuard allowedRoles={[props.role]}>
      <DashboardInner {...props} />
    </RoleGuard>
  );
}
