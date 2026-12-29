import { useTranslations } from 'next-intl';
import { ProductCard } from '@/components/catalog/product-card';
import type { HomeProduct } from '@/lib/home-api';
import { SectionHeader } from './section-header';

export interface HomeDealsSectionProps {
  deals: HomeProduct[];
}

export function HomeDealsSection({ deals }: HomeDealsSectionProps) {
  const t = useTranslations('Home.sections');

  if (deals.length === 0) {
    return null;
  }

  return (
    <section className="mt-10 sm:mt-12">
      <SectionHeader
        title={t('dealsTitle')}
        subtitle={t('dealsSubtitle')}
        actionHref="/products?onSale=true"
        actionLabel={t('viewAll')}
      />

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {deals.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}
