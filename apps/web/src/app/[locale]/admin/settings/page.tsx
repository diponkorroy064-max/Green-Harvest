import { setRequestLocale } from 'next-intl/server';
import { use } from 'react';
import { AdminSettingsView } from '@/components/admin/admin-settings-view';

interface AdminSettingsPageProps {
  params: Promise<{ locale: string }>;
}

export default function AdminSettingsPage({ params }: AdminSettingsPageProps) {
  const { locale } = use(params);
  setRequestLocale(locale);

  return <AdminSettingsView />;
}
