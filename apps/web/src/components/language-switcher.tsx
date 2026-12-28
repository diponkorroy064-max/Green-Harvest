'use client';

import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';
import { routing, type AppLocale } from '@/i18n/routing';

export function LanguageSwitcher() {
  const t = useTranslations('Common');
  const activeLocale = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  const handleSwitch = (nextLocale: AppLocale) => {
    if (nextLocale === activeLocale) {
      return;
    }
    router.replace(pathname, { locale: nextLocale });
  };

  return (
    <div
      role="group"
      aria-label={t('languageSwitcherLabel')}
      className="inline-flex shrink-0 items-center rounded-lg border border-line bg-surface-card p-0.5"
    >
      {routing.locales.map((locale) => {
        const isActive = locale === activeLocale;
        return (
          <button
            key={locale}
            type="button"
            onClick={() => handleSwitch(locale)}
            aria-pressed={isActive}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors sm:text-sm ${
              isActive
                ? 'bg-brand-700 text-white'
                : 'text-ink-muted hover:bg-brand-50 hover:text-ink'
            }`}
          >
            {t(`locales.${locale}`)}
          </button>
        );
      })}
    </div>
  );
}
