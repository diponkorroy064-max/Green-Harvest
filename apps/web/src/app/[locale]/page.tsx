import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Suspense } from 'react';
import { HomeBestSellersSection } from '@/components/home/home-best-sellers-section';
import { HomeCategoriesSection } from '@/components/home/home-categories-section';
import { HomeDealsSection } from '@/components/home/home-deals-section';
import { HomeErrorBanner } from '@/components/home/home-error-banner';
import { HomeFarmersSection } from '@/components/home/home-farmers-section';
import { HomeFeaturedSection } from '@/components/home/home-featured-section';
import { HomeFreshHarvestSection } from '@/components/home/home-fresh-harvest-section';
import { HomeHero } from '@/components/home/home-hero';
import { HomeReviewsSection } from '@/components/home/home-reviews-section';
import { LoadingState } from '@/components/ui';
import { redirect } from '@/i18n/navigation';
import { fetchHomeData } from '@/lib/home-api';

const CATALOG_QUERY_KEYS = ['city', 'category', 'search', 'sort', 'page'] as const;

type SearchParamsRecord = Record<string, string | string[] | undefined>;

interface HomePageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParamsRecord>;
}

function buildCatalogRedirectQuery(query: SearchParamsRecord): string | null {
  const hasCatalogParam = CATALOG_QUERY_KEYS.some((key) => {
    const value = query[key];
    if (Array.isArray(value)) {
      return value.some((v) => v.length > 0);
    }
    return typeof value === 'string' && value.length > 0;
  });

  if (!hasCatalogParam) {
    return null;
  }

  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item.length > 0) {
          next.append(key, item);
        }
      }
    } else if (typeof value === 'string' && value.length > 0) {
      next.set(key, value);
    }
  }

  return next.toString();
}

async function HomeSections() {
  const { data, error } = await fetchHomeData();

  if (error || !data) {
    return <HomeErrorBanner />;
  }

  return (
    <>
      <HomeCategoriesSection categories={data.categories} />
      <HomeDealsSection deals={data.deals} />
      <HomeFeaturedSection featured={data.featured} />
      <HomeFreshHarvestSection freshHarvest={data.freshHarvest} />
      <HomeBestSellersSection bestSellers={data.bestSellers} />
      <HomeFarmersSection farmers={data.farmers} />
      <HomeReviewsSection reviews={data.latestReviews} />
    </>
  );
}

export default async function HomePage({ params, searchParams }: HomePageProps) {
  const { locale } = await params;
  setRequestLocale(locale);

  const resolvedSearchParams = await searchParams;
  const redirectQuery = buildCatalogRedirectQuery(resolvedSearchParams);
  if (redirectQuery !== null) {
    redirect({
      href: redirectQuery ? `/products?${redirectQuery}` : '/products',
      locale,
    });
  }

  const tCommon = await getTranslations({ locale, namespace: 'Common' });

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <HomeHero />
      <Suspense fallback={<LoadingState label={tCommon('loading')} />}>
        <HomeSections />
      </Suspense>
    </main>
  );
}
