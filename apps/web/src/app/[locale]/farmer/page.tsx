import { setRequestLocale } from 'next-intl/server';
import { use } from 'react';
import { RoleDashboardShell } from '@/components/dashboard/role-dashboard-shell';

interface FarmerDashboardPageProps {
  params: Promise<{ locale: string }>;
}

export default function FarmerDashboardPage({ params }: FarmerDashboardPageProps) {
  const { locale } = use(params);
  setRequestLocale(locale);

  return <RoleDashboardShell role="FARMER" titleKey="farmerTitle" subtitleKey="farmerSubtitle" />;
}
