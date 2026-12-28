import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ProductDetailView } from '@/components/catalog/product-detail-view';
import { routing } from '@/i18n/routing';
import { fetchCatalogProductDetailServer } from '@/lib/catalog-server';

interface ProductDetailPageProps {
  params: Promise<{ locale: string; id: string }>;
}

export async function generateMetadata({ params }: ProductDetailPageProps): Promise<Metadata> {
  const { locale, id } = await params;
  const resolvedLocale = hasLocale(routing.locales, locale) ? locale : routing.defaultLocale;
  const isBn = resolvedLocale === 'bn';

  const [product, tCommon, tDetail] = await Promise.all([
    fetchCatalogProductDetailServer(id),
    getTranslations({ locale: resolvedLocale, namespace: 'Common' }),
    getTranslations({ locale: resolvedLocale, namespace: 'ProductDetail' }),
  ]);

  if (!product) {
    return {
      title: `${tDetail('notFoundTitle')} | ${tCommon('brandName')}`,
      description: tDetail('notFoundDescription'),
    };
  }

  const title = isBn ? product.titleBn : product.title;
  const description = isBn ? product.descriptionBn : product.description;
  const primaryImage = product.images.find((img) => img.isPrimary) ?? product.images[0];

  return {
    title: `${title} | ${tCommon('brandName')}`,
    description,
    ...(primaryImage
      ? {
          openGraph: {
            title,
            description,
            images: [{ url: primaryImage.url }],
          },
        }
      : {}),
  };
}

export default async function ProductDetailPage({ params }: ProductDetailPageProps) {
  const { locale, id } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const product = await fetchCatalogProductDetailServer(id);
  if (!product) {
    notFound();
  }

  return <ProductDetailView product={product} />;
}
