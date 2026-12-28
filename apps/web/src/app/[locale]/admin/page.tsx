import { setRequestLocale } from 'next-intl/server';
import { use } from 'react';
import { AdminFarmersView } from '@/components/admin/admin-farmers-view';

interface AdminDashboardPageProps {
  params: Promise<{ locale: string }>;
}

export default function AdminDashboardPage({ params }: AdminDashboardPageProps) {
  const { locale } = use(params);
  setRequestLocale(locale);

  return <AdminFarmersView />;
}
