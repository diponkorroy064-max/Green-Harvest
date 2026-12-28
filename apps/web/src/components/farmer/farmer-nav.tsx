'use client';

import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';

export function FarmerNav() {
  const t = useTranslations('Farmer');
  const pathname = usePathname();

  const tabs = [
    { href: '/farmer', label: t('navProducts'), active: pathname === '/farmer' },
    {
      href: '/farmer/orders',
      label: t('navOrders'),
      active: pathname.startsWith('/farmer/orders'),
    },
    {
      href: '/farmer/earnings',
      label: t('navEarnings'),
      active: pathname.startsWith('/farmer/earnings'),
    },
  ];

  return (
    <nav className="mt-5 flex flex-wrap gap-2 border-b border-line pb-3">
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
  );
}
