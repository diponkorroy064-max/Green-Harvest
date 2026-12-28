import { setRequestLocale } from 'next-intl/server';
import { use } from 'react';
import { FarmerEarningsView } from '@/components/farmer/farmer-earnings-view';

interface FarmerEarningsPageProps {
  params: Promise<{ locale: string }>;
}

export default function FarmerEarningsPage({ params }: FarmerEarningsPageProps) {
  const { locale } = use(params);
  setRequestLocale(locale);

  return <FarmerEarningsView />;
}
