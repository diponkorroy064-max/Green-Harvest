import { setRequestLocale } from 'next-intl/server';
import { use } from 'react';
import { CheckoutView } from '@/components/checkout/checkout-view';

interface CheckoutPageProps {
  params: Promise<{ locale: string }>;
}

export default function CheckoutPage({ params }: CheckoutPageProps) {
  const { locale } = use(params);
  setRequestLocale(locale);

  return <CheckoutView />;
}
