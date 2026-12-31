import { setRequestLocale } from 'next-intl/server';
import { use } from 'react';
import { AdminMessagesView } from '@/components/admin/admin-messages-view';

interface AdminMessagesPageProps {
  params: Promise<{ locale: string }>;
}

export default function AdminMessagesPage({ params }: AdminMessagesPageProps) {
  const { locale } = use(params);
  setRequestLocale(locale);

  return <AdminMessagesView />;
}
