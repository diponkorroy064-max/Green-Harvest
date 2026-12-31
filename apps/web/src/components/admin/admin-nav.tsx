'use client';

import { useTranslations } from 'next-intl';
import { useAuth } from '@/components/auth/auth-provider';
import { Link, usePathname } from '@/i18n/navigation';

const DEMO_ADMIN_EMAIL = 'demo-admin@greenharvest.demo';

export function AdminNav() {
  const t = useTranslations('Admin');
  const { user } = useAuth();
  const pathname = usePathname();

  const tabs = [
    { href: '/admin', label: t('navFarmers'), active: pathname === '/admin' },
    {
      href: '/admin/products',
      label: t('navProducts'),
      active: pathname.startsWith('/admin/products'),
    },
    {
      href: '/admin/orders',
      label: t('navOrders'),
      active: pathname.startsWith('/admin/orders'),
    },
    {
      href: '/admin/settings',
      label: t('navSettings'),
      active: pathname.startsWith('/admin/settings'),
    },
    {
      href: '/admin/payouts',
      label: t('navPayouts'),
      active: pathname.startsWith('/admin/payouts'),
    },
    {
      href: '/admin/messages',
      label: t('navMessages'),
      active: pathname.startsWith('/admin/messages'),
    },
  ];

  const isDemoAdmin = user?.email.toLowerCase() === DEMO_ADMIN_EMAIL;

  return (
    <div className="mt-5 flex flex-col gap-3">
      {isDemoAdmin ? (
        <div
          role="status"
          className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-950"
        >
          {t('demoReadOnlyBanner')}
        </div>
      ) : null}

      <nav className="flex flex-wrap gap-2 border-b border-line pb-3">
        {tabs.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
              tab.active
                ? 'bg-brand-700 text-white'
                : 'border border-line bg-surface-card text-ink hover:bg-brand-50'
            }`}
          >
            {tab.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
