import { setRequestLocale } from 'next-intl/server';
import { use } from 'react';
import { RoleDashboardShell } from '@/components/dashboard/role-dashboard-shell';

interface AdminDashboardPageProps {
  params: Promise<{ locale: string }>;
}

export default function AdminDashboardPage({ params }: AdminDashboardPageProps) {
  const { locale } = use(params);
  setRequestLocale(locale);

  return <RoleDashboardShell role="ADMIN" titleKey="adminTitle" subtitleKey="adminSubtitle" />;
}
