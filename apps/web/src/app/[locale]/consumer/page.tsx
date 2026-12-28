import { setRequestLocale } from 'next-intl/server';
import { use } from 'react';
import { RoleDashboardShell } from '@/components/dashboard/role-dashboard-shell';

interface ConsumerDashboardPageProps {
  params: Promise<{ locale: string }>;
}

export default function ConsumerDashboardPage({ params }: ConsumerDashboardPageProps) {
  const { locale } = use(params);
  setRequestLocale(locale);

  return (
    <RoleDashboardShell role="CONSUMER" titleKey="consumerTitle" subtitleKey="consumerSubtitle" />
  );
}
