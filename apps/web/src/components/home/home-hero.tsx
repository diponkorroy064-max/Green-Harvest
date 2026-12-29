import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui';
import { Link } from '@/i18n/navigation';

export function HomeHero() {
  const t = useTranslations('Home');

  return (
    <section className="rounded-2xl border border-brand-200 bg-gradient-to-b from-brand-50 to-surface-card px-4 py-8 text-center sm:px-8 sm:py-12">
      <Badge variant="brand">{t('badge')}</Badge>
      <h1 className="mx-auto mt-4 max-w-3xl text-3xl font-bold tracking-tight text-ink sm:text-5xl">
        {t('title')}
      </h1>
      <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-ink-muted sm:text-base">
        {t('description')}
      </p>

      <div className="mt-6 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
        <Link
          href="/products"
          className="inline-flex h-11 items-center justify-center rounded-lg bg-brand-700 px-6 text-base font-medium text-white shadow-xs transition-colors hover:bg-brand-800"
        >
          {t('browseProductsCta')}
        </Link>
        <Link
          href="/register"
          className="inline-flex h-11 items-center justify-center rounded-lg border border-line bg-surface-card px-5 text-base font-medium text-ink transition-colors hover:bg-brand-50"
        >
          {t('secondaryCta')}
        </Link>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        <span className="text-xs font-medium text-ink-muted">{t('citiesLabel')}:</span>
        <Badge variant="neutral">{t('cities.dhaka')}</Badge>
        <Badge variant="neutral">{t('cities.rajshahi')}</Badge>
        <Badge variant="neutral">{t('cities.chattogram')}</Badge>
        <Badge variant="warning">{t('paymentBadge')}</Badge>
      </div>
    </section>
  );
}
