import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import type { HomeCategory } from '@/lib/home-api';
import { SectionHeader } from './section-header';

export interface HomeCategoriesSectionProps {
  categories: HomeCategory[];
}

function renderCategoryIcon(slug: string): ReactNode {
  const normalized = slug.trim().toLowerCase();
  const baseClass = 'h-6 w-6';

  switch (normalized) {
    case 'vegetables':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={baseClass}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 21c4.5-2.5 7-6.5 7-11.5C19 5.5 16 3 12 3S5 5.5 5 9.5C5 14.5 7.5 18.5 12 21Z"
          />
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v18M12 10l4-3M12 14l-4-3" />
        </svg>
      );
    case 'fruits':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={baseClass}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 7c-3.8 0-6.5 2.7-6.5 6.5 0 4.2 3 7.5 6.5 7.5s6.5-3.3 6.5-7.5C18.5 9.7 15.8 7 12 7Z"
          />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 7V4c0-1 1-2 2.5-2M12 5.5C10.5 3.8 8.5 3.5 7 4"
          />
        </svg>
      );
    case 'rice-grains':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={baseClass}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 21V4" />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 8c-2.5 0-4-1.5-4-4 2.5 0 4 1.5 4 4Zm0 0c2.5 0 4-1.5 4-4-2.5 0-4 1.5-4 4Zm0 5c-2.8 0-4.5-1.5-4.5-4 2.8 0 4.5 1.5 4.5 4Zm0 0c2.8 0 4.5-1.5 4.5-4-2.8 0-4.5 1.5-4.5 4Zm0 5c-2.5 0-4-1.4-4-3.5 2.5 0 4 1.4 4 3.5Zm0 0c2.5 0 4-1.4 4-3.5-2.5 0-4 1.4-4 3.5Z"
          />
        </svg>
      );
    case 'spices-herbs':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={baseClass}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M17 5c-1.5 0-2.5 1-2.5 2.5 0 4.5-3.5 8-8 9.5-.8.3-1.2 1.1-.8 1.9.7 1.3 2.5 2.1 4.8 2.1 5.5 0 9.5-4.5 9.5-10.5 0-3-1.2-5.5-3-5.5Z"
          />
          <path strokeLinecap="round" strokeLinejoin="round" d="M17 5c.3-1.2 1.2-2 2.5-2" />
        </svg>
      );
    case 'dairy-honey':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={baseClass}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M8 4h8v3l2 3v8a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3v-8l2-3V4Z"
          />
          <path strokeLinecap="round" strokeLinejoin="round" d="M7 13h10M8 4h8" />
        </svg>
      );
    default:
      // Fallback icon for any newly added category slug
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={baseClass}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M11 20A7 7 0 0 1 4 13C4 7 11 4 20 4c0 9-3 16-9 16Zm0 0V11"
          />
        </svg>
      );
  }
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

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {categories.map((cat) => (
          <Link
            key={cat.id}
            href={`/products?category=${encodeURIComponent(cat.slug)}`}
            className="group flex flex-col items-start gap-3 rounded-xl border border-line bg-surface-card p-4 transition-colors hover:border-brand-600 hover:bg-brand-50/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-100 text-brand-800 transition-colors group-hover:bg-brand-700 group-hover:text-white">
              {renderCategoryIcon(cat.slug)}
            </span>
            <div className="min-w-0">
              <span className="block truncate text-sm font-semibold text-ink sm:text-base">
                {isBn ? cat.nameBn : cat.name}
              </span>
              <span className="mt-0.5 block text-xs text-ink-muted">
                {t('categoryCount', { count: cat.productCount })}
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
