import type { Metadata } from 'next';
import { hasLocale, useTranslations } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Suspense, use } from 'react';
import { CatalogBrowser } from '@/components/catalog/catalog-browser';
import { LoadingState } from '@/components/ui';
import { routing } from '@/i18n/routing';

interface ProductsPageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const resolvedLocale = hasLocale(routing.locales, locale) ? locale : routing.defaultLocale;
  const t = await getTranslations({ locale: resolvedLocale, namespace: 'Metadata' });

  return {
    title: t('productsTitle'),
    description: t('productsDescription'),
    openGraph: {
      title: t('productsTitle'),
      description: t('productsDescription'),
      type: 'website',
    },
  };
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
