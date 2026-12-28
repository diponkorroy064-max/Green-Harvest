import { setRequestLocale } from 'next-intl/server';
import { use } from 'react';
import { AdminOrdersView } from '@/components/admin/admin-orders-view';

interface AdminOrdersPageProps {
  params: Promise<{ locale: string }>;
}

export default function AdminOrdersPage({ params }: AdminOrdersPageProps) {
  const { locale } = use(params);
  setRequestLocale(locale);

  return <AdminOrdersView />;
}
