import { setRequestLocale } from 'next-intl/server';
import { use } from 'react';
import { AdminPayoutsView } from '@/components/admin/admin-payouts-view';

interface AdminPayoutsPageProps {
  params: Promise<{ locale: string }>;
}

export default function AdminPayoutsPage({ params }: AdminPayoutsPageProps) {
  const { locale } = use(params);
  setRequestLocale(locale);

  return <AdminPayoutsView />;
}
