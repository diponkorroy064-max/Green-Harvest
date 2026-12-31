import { useTranslations } from 'next-intl';
import { ProductCard } from '@/components/catalog/product-card';
import type { HomeProduct } from '@/lib/home-api';
import { SectionHeader } from './section-header';

export interface HomeFreshHarvestSectionProps {
  freshHarvest: HomeProduct[];
}

export function HomeFreshHarvestSection({ freshHarvest }: HomeFreshHarvestSectionProps) {
  const t = useTranslations('Home.sections');

  if (freshHarvest.length === 0) {
    return null;
  }

  return (
    <section className="mt-10 sm:mt-12">
      <SectionHeader
        title={t('freshHarvestTitle')}
        subtitle={t('freshHarvestSubtitle')}
        actionHref="/products?sort=freshness"
        actionLabel={t('viewAll')}
      />

      <div
        role="region"
        aria-label={t('freshHarvestTitle')}
        tabIndex={0}
        className="mt-4 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
      >
        {freshHarvest.map((product) => (
          <div key={product.id} className="w-[260px] shrink-0 snap-start sm:w-[280px]">
            <ProductCard product={product} />
          </div>
        ))}
      </div>
    </section>
  );
}
