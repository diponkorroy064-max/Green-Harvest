import { setRequestLocale } from 'next-intl/server';
import { use } from 'react';
import { CartView } from '@/components/cart/cart-view';

interface CartPageProps {
  params: Promise<{ locale: string }>;
}

export default function CartPage({ params }: CartPageProps) {
  const { locale } = use(params);
  setRequestLocale(locale);

  return <CartView />;
}
