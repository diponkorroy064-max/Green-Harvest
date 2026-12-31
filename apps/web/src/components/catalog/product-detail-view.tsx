'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useDispatch } from 'react-redux';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
} from '@/components/ui';
import { Link } from '@/i18n/navigation';
import type { CatalogProductDetail } from '@/lib/catalog-api';
import { addToCart } from '@/store/cart-slice';
import type { AppDispatch } from '@/store';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function computeDaysOfFreshnessLeft(expiresAtIsoDate: string): number {
  const expiry = new Date(`${expiresAtIsoDate}T00:00:00.000Z`);
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const diffDays = Math.floor((expiry.getTime() - todayUtc) / MS_PER_DAY);
  return Math.max(0, diffDays);
}

export interface ProductDetailViewProps {
  product: CatalogProductDetail;
}

export function ProductDetailView({ product }: ProductDetailViewProps) {
  const t = useTranslations('ProductDetail');
  const tCatalog = useTranslations('Catalog');
  const locale = useLocale();
  const isBn = locale === 'bn';
  const dispatch = useDispatch<AppDispatch>();

  const primaryIndex = Math.max(
    0,
    product.images.findIndex((img) => img.isPrimary),
  );
  const [selectedImageIndex, setSelectedImageIndex] = useState(primaryIndex);
  const [quantity, setQuantity] = useState('1');
  const [addedFeedback, setAddedFeedback] = useState(false);

  const maxStock = Number(product.stockQuantity);
  const activeImage = product.images[selectedImageIndex] ?? product.images[0] ?? null;
  const displayTitle = isBn ? product.titleBn : product.title;
  const displayDesc = isBn ? product.descriptionBn : product.description;
  const displayCategory = isBn ? product.category.nameBn : product.category.name;
  const daysLeft = computeDaysOfFreshnessLeft(product.expiresAt);

  const handleAddToCart = () => {
    const parsedQty = Number(quantity);
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      return;
    }

    dispatch(
      addToCart({
        productId: product.id,
        title: product.title,
        titleBn: product.titleBn,
        unitPrice: product.effectiveUnitPrice,
        unit: product.unit,
        quantity: Math.min(parsedQty, maxStock),
        maxStock,
        imageUrl: activeImage?.url ?? null,
        cityIds: product.cities.map((c) => c.id),
      }),
    );

    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 2000);
  };

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <Link
        href="/products"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-800 hover:underline"
      >
        <span aria-hidden="true">←</span>
        <span>{t('backToCatalog')}</span>
      </Link>

      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
        {/* Images */}
        <div className="min-w-0 lg:col-span-6">
          <div className="aspect-[4/3] w-full overflow-hidden rounded-2xl border border-line bg-brand-50">
            {activeImage ? (
              <img
                src={activeImage.url}
                alt={displayTitle}
                width={800}
                height={600}
                fetchPriority="high"
                decoding="async"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-brand-700/40">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  className="h-16 w-16"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M11 20A7 7 0 0 1 4 13C4 7 11 4 20 4c0 9-3 16-9 16Zm0 0V11"
                  />
                </svg>
              </div>
            )}
          </div>

          {product.images.length > 1 ? (
            <div className="mt-3 grid grid-cols-4 gap-2">
              {product.images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setSelectedImageIndex(idx)}
                  className={`aspect-square overflow-hidden rounded-lg border-2 transition-colors ${
                    idx === selectedImageIndex ? 'border-brand-700' : 'border-line'
                  }`}
                >
                  <img
                    src={img.url}
                    alt={`${displayTitle} ${idx + 1}`}
                    width={200}
                    height={200}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {/* Details & Add to Cart */}
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-6">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="brand">{displayCategory}</Badge>
              <Badge variant="neutral">
                {t('gradeLabel')}: {product.grade}
              </Badge>
              <Badge variant={daysLeft <= 1 ? 'warning' : 'success'}>
                {t('freshnessLeftLabel')}:{' '}
                {daysLeft === 0 ? t('freshnessToday') : t('daysLeft', { days: daysLeft })}
              </Badge>
            </div>

            <h1 className="mt-3 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              {displayTitle}
            </h1>

            <div className="mt-2 flex flex-wrap items-baseline gap-2.5">
              <p className="text-2xl font-bold text-brand-800">
                {tCatalog('pricePerUnit', {
                  price: product.effectiveUnitPrice,
                  unit: product.unit,
                })}
              </p>
              {product.discountPercent !== null ? (
                <span className="text-sm text-ink-muted line-through">৳{product.unitPrice}</span>
              ) : null}
            </div>

            <p className="mt-3 text-sm leading-relaxed text-ink-muted sm:text-base">
              {displayDesc}
            </p>
          </div>

          <Card>
            <CardContent className="grid grid-cols-1 gap-3 pt-4 text-sm sm:grid-cols-2 sm:pt-5">
              <div>
                <span className="text-xs text-ink-muted">{t('harvestDateLabel')}</span>
                <p className="font-medium text-ink">{product.harvestDate}</p>
              </div>
              <div>
                <span className="text-xs text-ink-muted">{t('freshnessLeftLabel')}</span>
                <p className="font-medium text-ink">
                  {daysLeft === 0 ? t('freshnessToday') : t('daysLeft', { days: daysLeft })}
                </p>
              </div>
              <div>
                <span className="text-xs text-ink-muted">{t('farmerLabel')}</span>
                <p className="font-medium text-ink">
                  {product.farmer.farmName ?? product.farmer.name}
                </p>
              </div>
              {product.farmer.district ? (
                <div>
                  <span className="text-xs text-ink-muted">{t('districtLabel')}</span>
                  <p className="font-medium text-ink">{product.farmer.district}</p>
                </div>
              ) : null}
              <div className="sm:col-span-2">
                <span className="text-xs text-ink-muted">{t('availableCitiesLabel')}</span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {product.cities.map((c) => (
                    <Badge key={c.id} variant="neutral">
                      {isBn ? c.nameBn : c.name}
                    </Badge>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Add to Cart Box */}
          <Card>
            <CardContent className="flex flex-col gap-3 pt-4 sm:pt-5">
              <p className="text-sm font-medium text-ink-muted">
                {t('stockAvailable', { stock: product.stockQuantity, unit: product.unit })}
              </p>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="w-full sm:w-36">
                  <Input
                    type="number"
                    min="0.1"
                    max={maxStock}
                    step="0.5"
                    label={t('quantityLabel', { unit: product.unit })}
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                  />
                </div>
                <Button
                  variant="primary"
                  size="md"
                  className="w-full sm:flex-1"
                  onClick={handleAddToCart}
                >
                  {addedFeedback ? t('addedToCart') : t('addToCart')}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Reviews */}
      <section aria-labelledby="reviews-heading" className="mt-10 sm:mt-14">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="reviews-heading" className="text-xl font-bold text-ink">
            {t('reviewsTitle')}
          </h2>
          {product.rating.average !== null ? (
            <p className="text-sm font-semibold text-brand-800">
              {t('averageRating', {
                average: product.rating.average,
                count: product.rating.count,
              })}
            </p>
          ) : null}
        </div>

        <div className="mt-4">
          {product.reviews.length === 0 ? (
            <EmptyState title={t('noReviewsTitle')} description={t('noReviewsDescription')} />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {product.reviews.map((review) => (
                <Card key={review.id}>
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-sm">{review.consumerName}</CardTitle>
                      <Badge variant="brand">{review.rating} / 5</Badge>
                    </div>
                    {review.comment ? <CardDescription>{review.comment}</CardDescription> : null}
                  </CardHeader>
                </Card>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
