'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  EmptyState,
  LoadingState,
} from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { fetchPublicCities, refreshCatalogProducts, type PublicCity } from '@/lib/catalog-api';
import type { AppDispatch, RootState } from '@/store';
import {
  clearCart,
  removeFromCart,
  removeUnavailableForCity,
  selectCartHydrated,
  selectCartItems,
  selectUnavailableItemsForCity,
  setSelectedCity,
  syncCartItems,
  updateCartQuantity,
} from '@/store/cart-slice';

export function CartView() {
  const t = useTranslations('Cart');
  const tCommon = useTranslations('Common');
  const tCatalog = useTranslations('Catalog');
  const locale = useLocale();
  const isBn = locale === 'bn';

  const dispatch = useDispatch<AppDispatch>();
  const hydrated = useSelector(selectCartHydrated);
  const items = useSelector(selectCartItems);
  const selectedCityId = useSelector((state: RootState) => state.cart.selectedCityId);

  const [cities, setCities] = useState<PublicCity[]>([]);

  useEffect(() => {
    let active = true;
    fetchPublicCities()
      .then((list) => {
        if (!active) return;
        setCities(list);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const itemIdsKey = items.map((i) => i.productId).join(',');

  useEffect(() => {
    if (!hydrated || !itemIdsKey) {
      return;
    }
    let active = true;
    const ids = itemIdsKey.split(',');
    refreshCatalogProducts(ids)
      .then((freshItems) => {
        if (!active || freshItems.length === 0) return;
        dispatch(
          syncCartItems(
            freshItems.map((p) => {
              const primaryImage = p.images.find((img) => img.isPrimary) ?? p.images[0] ?? null;
              return {
                productId: p.id,
                title: p.title,
                titleBn: p.titleBn,
                unitPrice: p.effectiveUnitPrice,
                maxStock: Number(p.stockQuantity),
                imageUrl: primaryImage?.url ?? null,
                cityIds: p.cities.map((c) => c.id),
              };
            }),
          ),
        );
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [hydrated, itemIdsKey, dispatch]);

  if (!hydrated) {
    return (
      <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
        <LoadingState label={tCommon('loading')} />
      </main>
    );
  }

  const activeCity = cities.find((c) => c.id === selectedCityId) ?? null;
  const unavailableItems = selectUnavailableItemsForCity(items, activeCity?.id ?? null);
  const unavailableIds = new Set(unavailableItems.map((i) => i.productId));

  const subtotal = items.reduce((sum, item) => sum + Number(item.unitPrice) * item.quantity, 0);
  const deliveryFee = activeCity ? Number(activeCity.deliveryFee) : 0;
  const estimatedTotal = subtotal + deliveryFee;

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{t('title')}</h1>
          <p className="mt-1 text-sm text-ink-muted">{t('subtitle')}</p>
        </div>
        {items.length > 0 ? (
          <Button variant="ghost" size="sm" onClick={() => dispatch(clearCart())}>
            {t('clearCart')}
          </Button>
        ) : null}
      </div>

      {/* City Selector in Cart */}
      {cities.length > 0 && items.length > 0 ? (
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-ink">{t('selectCityPrompt')}:</span>
          {cities.map((c) => {
            const isSelected = c.id === selectedCityId;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => dispatch(setSelectedCity({ id: c.id, name: c.name }))}
                aria-pressed={isSelected}
                className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  isSelected
                    ? 'bg-brand-700 text-white'
                    : 'border border-line bg-surface-card text-ink hover:bg-brand-50'
                }`}
              >
                {isBn ? c.nameBn : c.name} ({tCatalog('deliveryFee', { fee: c.deliveryFee })})
              </button>
            );
          })}
        </div>
      ) : null}

      {/* City Incompatibility Warning */}
      {activeCity && unavailableItems.length > 0 ? (
        <div
          role="alert"
          className="mt-5 flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-amber-950">{t('cityWarningTitle')}</h2>
            <p className="mt-1 text-sm text-amber-900">
              {t('cityWarningDescription', {
                city: isBn ? activeCity.nameBn : activeCity.name,
                items: unavailableItems.map((i) => (isBn ? i.titleBn : i.title)).join(', '),
              })}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => dispatch(removeUnavailableForCity(activeCity.id))}
          >
            {t('removeUnavailable')}
          </Button>
        </div>
      ) : null}

      <div className="mt-6">
        {items.length === 0 ? (
          <EmptyState
            title={t('emptyTitle')}
            description={t('emptyDescription')}
            action={
              <Link
                href="/products"
                className="inline-flex h-10 items-center justify-center rounded-lg bg-brand-700 px-4 text-sm font-medium text-white transition-colors hover:bg-brand-800"
              >
                {t('browseCatalog')}
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="flex flex-col gap-3 lg:col-span-8">
              {items.map((item) => {
                const displayTitle = isBn ? item.titleBn : item.title;
                const isUnavailable = unavailableIds.has(item.productId);
                const lineTotal = (Number(item.unitPrice) * item.quantity).toFixed(2);

                return (
                  <Card
                    key={item.productId}
                    className={isUnavailable ? 'border-amber-300 bg-amber-50/40' : ''}
                  >
                    <CardContent className="flex flex-col gap-3 pt-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-brand-50">
                          {item.imageUrl ? (
                            <img
                              src={item.imageUrl}
                              alt={displayTitle}
                              className="h-full w-full object-cover"
                            />
                          ) : null}
                        </div>
                        <div className="min-w-0">
                          <Link
                            href={`/products/${item.productId}`}
                            className="block truncate font-semibold text-ink hover:text-brand-800 hover:underline"
                          >
                            {displayTitle}
                          </Link>
                          <p className="text-sm text-ink-muted">
                            {tCatalog('pricePerUnit', { price: item.unitPrice, unit: item.unit })}
                          </p>
                          {isUnavailable ? (
                            <div className="mt-1">
                              <Badge variant="warning">{t('unavailableInCity')}</Badge>
                            </div>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                        <div className="inline-flex items-center rounded-lg border border-line bg-surface-card">
                          <button
                            type="button"
                            aria-label={t('decreaseQty')}
                            onClick={() =>
                              dispatch(
                                updateCartQuantity({
                                  productId: item.productId,
                                  quantity: item.quantity - 1,
                                }),
                              )
                            }
                            className="px-2.5 py-1 text-sm font-semibold text-ink hover:bg-brand-50"
                          >
                            −
                          </button>
                          <span className="min-w-10 px-2 text-center text-sm font-medium text-ink">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={t('increaseQty')}
                            disabled={item.quantity >= item.maxStock}
                            onClick={() =>
                              dispatch(
                                updateCartQuantity({
                                  productId: item.productId,
                                  quantity: item.quantity + 1,
                                }),
                              )
                            }
                            className="px-2.5 py-1 text-sm font-semibold text-ink hover:bg-brand-50 disabled:opacity-40"
                          >
                            +
                          </button>
                        </div>

                        <span className="font-bold text-brand-800">৳{lineTotal}</span>

                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => dispatch(removeFromCart(item.productId))}
                        >
                          {t('remove')}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            <div className="lg:col-span-4">
              <Card>
                <CardHeader>
                  <CardTitle>{t('estimatedTotal')}</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-ink-muted">{t('subtotal')}</span>
                    <span className="font-medium text-ink">৳{subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-ink-muted">{t('deliveryFee')}</span>
                    <span className="font-medium text-ink">৳{deliveryFee.toFixed(2)}</span>
                  </div>
                </CardContent>
                <CardFooter className="flex-col items-stretch gap-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-ink">{t('estimatedTotal')}</span>
                    <span className="text-lg font-bold text-brand-800">
                      ৳{estimatedTotal.toFixed(2)}
                    </span>
                  </div>
                  <Link
                    href="/checkout"
                    className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-brand-700 px-4 text-sm font-medium text-white transition-colors hover:bg-brand-800"
                  >
                    {t('proceedToCheckout')}
                  </Link>
                </CardFooter>
              </Card>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
