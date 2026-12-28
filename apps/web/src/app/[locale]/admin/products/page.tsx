import { setRequestLocale } from 'next-intl/server';
import { use } from 'react';
import { AdminProductsView } from '@/components/admin/admin-products-view';

interface AdminProductsPageProps {
  params: Promise<{ locale: string }>;
}

export default function AdminProductsPage({ params }: AdminProductsPageProps) {
  const { locale } = use(params);
  setRequestLocale(locale);

  return <AdminProductsView />;
}
