import { useTranslations } from 'next-intl';
import { ProductCard } from '@/components/catalog/product-card';
import type { HomeProduct } from '@/lib/home-api';
import { SectionHeader } from './section-header';

export interface HomeFeaturedSectionProps {
  featured: HomeProduct[];
}

export function HomeFeaturedSection({ featured }: HomeFeaturedSectionProps) {
  const t = useTranslations('Home.sections');

  if (featured.length === 0) {
    return null;
  }

  return (
    <section className="mt-10 sm:mt-12">
      <SectionHeader
        title={t('featuredTitle')}
        subtitle={t('featuredSubtitle')}
        actionHref="/products"
        actionLabel={t('viewAll')}
      />

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {featured.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}
