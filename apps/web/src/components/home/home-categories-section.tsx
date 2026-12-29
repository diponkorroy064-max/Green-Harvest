import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import type { HomeCategory } from '@/lib/home-api';
import { SectionHeader } from './section-header';

export interface HomeCategoriesSectionProps {
  categories: HomeCategory[];
}

export function HomeCategoriesSection({ categories }: HomeCategoriesSectionProps) {
  const t = useTranslations('Home.sections');
  const locale = useLocale();
  const isBn = locale === 'bn';

  if (categories.length === 0) {
    return null;
  }

  return (
    <section className="mt-10 sm:mt-12">
      <SectionHeader
        title={t('categoriesTitle')}
        subtitle={t('categoriesSubtitle')}
        actionHref="/products"
        actionLabel={t('viewAll')}
      />

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {categories.map((cat) => (
          <Link
            key={cat.id}
            href={`/products?category=${encodeURIComponent(cat.slug)}`}
            className="flex flex-col justify-between rounded-xl border border-line bg-surface-card p-4 transition-colors hover:border-brand-600 hover:bg-brand-50/50"
          >
            <span className="text-sm font-semibold text-ink sm:text-base">
              {isBn ? cat.nameBn : cat.name}
            </span>
            <span className="mt-1 text-xs text-ink-muted">
              {t('categoryCount', { count: cat.productCount })}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
