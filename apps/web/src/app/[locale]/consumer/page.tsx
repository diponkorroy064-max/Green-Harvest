import { setRequestLocale } from 'next-intl/server';
import { use } from 'react';
import { ConsumerOrdersView } from '@/components/consumer/consumer-orders-view';

interface ConsumerDashboardPageProps {
  params: Promise<{ locale: string }>;
}

export default function ConsumerDashboardPage({ params }: ConsumerDashboardPageProps) {
  const { locale } = use(params);
  setRequestLocale(locale);

  return <ConsumerOrdersView />;
}
