import { setRequestLocale } from 'next-intl/server';
import { use } from 'react';
import { ConsumerOrderDetailView } from '@/components/consumer/consumer-order-detail-view';

interface ConsumerOrderDetailPageProps {
  params: Promise<{ locale: string; id: string }>;
}

export default function ConsumerOrderDetailPage({ params }: ConsumerOrderDetailPageProps) {
  const { locale, id } = use(params);
  setRequestLocale(locale);

  return <ConsumerOrderDetailView orderId={id} />;
}
