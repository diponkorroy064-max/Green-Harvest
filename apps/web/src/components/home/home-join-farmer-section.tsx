import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui';
import { Link } from '@/i18n/navigation';

export function HomeJoinFarmerSection() {
  const t = useTranslations('Home.joinFarmer');

  return (
    <section className="mt-12 rounded-2xl border border-brand-200 bg-gradient-to-r from-brand-800 to-brand-900 px-5 py-8 text-white sm:mt-14 sm:px-8 sm:py-10">
      <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
        <div className="min-w-0 max-w-2xl">
          <Badge variant="brand">{t('badge')}</Badge>
          <h2 className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {t('title')}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-brand-100 sm:text-base">
            {t('description')}
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-stretch gap-2.5 sm:flex-row sm:items-center">
          <Link
            href="/register?role=FARMER"
            className="inline-flex h-11 items-center justify-center rounded-lg bg-white px-6 text-sm font-semibold text-brand-900 shadow-xs transition-colors hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:text-base"
          >
            {t('cta')}
          </Link>
          <Link
            href="/#faq"
            className="inline-flex h-11 items-center justify-center rounded-lg border border-brand-400/60 px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-700/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:text-base"
          >
            {t('learnMore')}
          </Link>
        </div>
      </div>
    </section>
  );
}
