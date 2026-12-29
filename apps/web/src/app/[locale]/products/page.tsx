import { useTranslations } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { Suspense, use } from 'react';
import { CatalogBrowser } from '@/components/catalog/catalog-browser';
import { LoadingState } from '@/components/ui';

interface ProductsPageProps {
  params: Promise<{ locale: string }>;
}

export default function ProductsPage({ params }: ProductsPageProps) {
  const { locale } = use(params);
  setRequestLocale(locale);

  const tCommon = useTranslations('Common');

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <Suspense fallback={<LoadingState label={tCommon('loading')} />}>
        <CatalogBrowser />
      </Suspense>
    </main>
  );
}
