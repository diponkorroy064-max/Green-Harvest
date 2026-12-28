import { setRequestLocale } from 'next-intl/server';
import { use } from 'react';
import { FarmerOrdersView } from '@/components/farmer/farmer-orders-view';

interface FarmerOrdersPageProps {
  params: Promise<{ locale: string }>;
}

export default function FarmerOrdersPage({ params }: FarmerOrdersPageProps) {
  const { locale } = use(params);
  setRequestLocale(locale);

  return <FarmerOrdersView />;
}
