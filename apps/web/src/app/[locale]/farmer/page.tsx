import { setRequestLocale } from 'next-intl/server';
import { use } from 'react';
import { FarmerDashboardView } from '@/components/farmer/farmer-dashboard-view';

interface FarmerDashboardPageProps {
  params: Promise<{ locale: string }>;
}

export default function FarmerDashboardPage({ params }: FarmerDashboardPageProps) {
  const { locale } = use(params);
  setRequestLocale(locale);

  return <FarmerDashboardView />;
}
