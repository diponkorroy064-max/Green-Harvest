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

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {freshHarvest.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}
