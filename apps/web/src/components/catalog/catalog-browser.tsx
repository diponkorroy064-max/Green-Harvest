'use client';

import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
} from '@/components/ui';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import {
  fetchCatalogProducts,
  fetchPublicCategories,
  fetchPublicCities,
  type CatalogListResponse,
  type CatalogSort,
  type PublicCategory,
  type PublicCity,
} from '@/lib/catalog-api';
import type { AppDispatch } from '@/store';
import {
  removeUnavailableForCity,
  selectCartHydrated,
  selectCartItems,
  selectUnavailableItemsForCity,
  setSelectedCity,
} from '@/store/cart-slice';

const VALID_SORTS = new Set<CatalogSort>(['newest', 'price_asc', 'price_desc', 'freshness']);
const PAGE_LIMIT = 9;

function parseSort(raw: string | null): CatalogSort {
  if (raw && VALID_SORTS.has(raw as CatalogSort)) {
    return raw as CatalogSort;
  }
  return 'newest';
}

function parsePage(raw: string | null): number {
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : 1;
}

export function CatalogBrowser() {
  const t = useTranslations('Catalog');
  const tCart = useTranslations('Cart');
  const tCommon = useTranslations('Common');
  const locale = useLocale();
  const isBn = locale === 'bn';

  const dispatch = useDispatch<AppDispatch>();
  const cartHydrated = useSelector(selectCartHydrated);
  const cartItems = useSelector(selectCartItems);

  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  const city = searchParams.get('city') ?? '';
  const category = searchParams.get('category') ?? '';
  const search = searchParams.get('search') ?? '';
  const sort = parseSort(searchParams.get('sort'));
  const page = parsePage(searchParams.get('page'));

  const [searchDraft, setSearchDraft] = useState(search);
  const [cities, setCities] = useState<PublicCity[]>([]);
  const [categories, setCategories] = useState<PublicCategory[]>([]);
  const [catalog, setCatalog] = useState<CatalogListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    setSearchDraft(search);
  }, [search]);

  useEffect(() => {
    let active = true;
    Promise.all([fetchPublicCities(), fetchPublicCategories()])
      .then(([cityList, categoryList]) => {
        if (!active) return;
        setCities(cityList);
        setCategories(categoryList);
      })
      .catch(() => {
        // Metadata load failures are non-fatal; catalog error state handles API outages.
      });

    return () => {
      active = false;
    };
  }, []);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError(false);

    try {
      const data = await fetchCatalogProducts({
        ...(city ? { city } : {}),
        ...(category ? { category } : {}),
        ...(search ? { search } : {}),
        sort,
        page,
        limit: PAGE_LIMIT,
      });
      setCatalog(data);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [city, category, search, sort, page]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const updateUrlParams = useCallback(
    (updates: Record<string, string | null>, resetPage = true) => {
      const next = new URLSearchParams(searchParams.toString());

      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === '') {
          next.delete(key);
        } else {
          next.set(key, value);
        }
      }

      if (resetPage) {
        next.delete('page');
      } else if (next.get('page') === '1') {
        next.delete('page');
      }

      if (next.get('sort') === 'newest') {
        next.delete('sort');
      }

      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [searchParams, pathname, router],
  );

  const handleSearchSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    updateUrlParams({ search: searchDraft.trim() || null }, true);
  };

  const hasActiveFilters = Boolean(city || category || search || sort !== 'newest');
  const selectedCityObj =
    cities.find((c) => city.toLowerCase() === c.name.toLowerCase() || city === c.id) ?? null;
  const unavailableCartItems =
    cartHydrated && selectedCityObj
      ? selectUnavailableItemsForCity(cartItems, selectedCityObj.id)
      : [];

  return (
    <section aria-labelledby="catalog-heading" className="mt-8 sm:mt-12">
      <div className="flex flex-col gap-1">
        <h2 id="catalog-heading" className="text-2xl font-bold tracking-tight text-ink">
          {t('sectionTitle')}
        </h2>
        <p className="text-sm text-ink-muted">{t('sectionSubtitle')}</p>
      </div>

      {/* City Selector */}
      <div
        role="group"
        aria-label={t('citySelectorLabel')}
        className="mt-5 flex flex-wrap items-center gap-2"
      >
        <button
          type="button"
          onClick={() => {
            dispatch(setSelectedCity({ id: null, name: null }));
            updateUrlParams({ city: null }, true);
          }}
          aria-pressed={city === ''}
          className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
            city === ''
              ? 'bg-brand-700 text-white'
              : 'border border-line bg-surface-card text-ink hover:bg-brand-50'
          }`}
        >
          {t('allCities')}
        </button>

        {cities.map((c) => {
          const isSelected = city.toLowerCase() === c.name.toLowerCase() || city === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                dispatch(setSelectedCity({ id: c.id, name: c.name }));
                updateUrlParams({ city: c.name }, true);
              }}
              aria-pressed={isSelected}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                isSelected
                  ? 'bg-brand-700 text-white'
                  : 'border border-line bg-surface-card text-ink hover:bg-brand-50'
              }`}
            >
              <span>{isBn ? c.nameBn : c.name}</span>
              <span className={`text-xs ${isSelected ? 'text-brand-100' : 'text-ink-muted'}`}>
                ({t('deliveryFee', { fee: c.deliveryFee })})
              </span>
            </button>
          );
        })}
      </div>

      {/* Warn when changing city makes cart items unavailable */}
      {selectedCityObj && unavailableCartItems.length > 0 ? (
        <div
          role="alert"
          className="mt-4 flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-amber-950">{tCart('cityWarningTitle')}</h3>
            <p className="mt-1 text-sm text-amber-900">
              {tCart('cityWarningDescription', {
                city: isBn ? selectedCityObj.nameBn : selectedCityObj.name,
                items: unavailableCartItems.map((i) => (isBn ? i.titleBn : i.title)).join(', '),
              })}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => dispatch(removeUnavailableForCity(selectedCityObj.id))}
            >
              {tCart('removeUnavailable')}
            </Button>
            <Link
              href="/cart"
              className="inline-flex h-9 items-center justify-center rounded-lg bg-brand-700 px-3 text-sm font-medium text-white hover:bg-brand-800"
            >
              {tCart('viewCart')}
            </Link>
          </div>
        </div>
      ) : null}

      {/* Search, Category & Sort Bar */}
      <div className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-line bg-surface-card p-3 sm:grid-cols-12 sm:p-4">
        <form onSubmit={handleSearchSubmit} className="flex min-w-0 items-end gap-2 sm:col-span-6">
          <div className="min-w-0 flex-1">
            <Input
              label={t('searchLabel')}
              placeholder={t('searchPlaceholder')}
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
            />
          </div>
          <Button type="submit" size="md">
            {t('searchButton')}
          </Button>
        </form>

        <div className="flex min-w-0 flex-col gap-1.5 sm:col-span-3">
          <label htmlFor="catalog-category" className="text-sm font-medium text-ink">
            {t('categoryLabel')}
          </label>
          <select
            id="catalog-category"
            value={category}
            onChange={(e) => updateUrlParams({ category: e.target.value || null }, true)}
            className="h-10 w-full min-w-0 rounded-lg border border-line bg-surface-card px-3 text-sm text-ink focus:border-brand-700 focus:outline-2 focus:outline-brand-600"
          >
            <option value="">{t('allCategories')}</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.slug}>
                {isBn ? cat.nameBn : cat.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex min-w-0 flex-col gap-1.5 sm:col-span-3">
          <label htmlFor="catalog-sort" className="text-sm font-medium text-ink">
            {t('sortLabel')}
          </label>
          <select
            id="catalog-sort"
            value={sort}
            onChange={(e) => updateUrlParams({ sort: e.target.value }, true)}
            className="h-10 w-full min-w-0 rounded-lg border border-line bg-surface-card px-3 text-sm text-ink focus:border-brand-700 focus:outline-2 focus:outline-brand-600"
          >
            <option value="newest">{t('sortOptions.newest')}</option>
            <option value="price_asc">{t('sortOptions.price_asc')}</option>
            <option value="price_desc">{t('sortOptions.price_desc')}</option>
            <option value="freshness">{t('sortOptions.freshness')}</option>
          </select>
        </div>
      </div>

      {/* Active Filter Summary */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-ink-muted">
          {catalog ? t('resultsCount', { count: catalog.pagination.total }) : ''}
        </p>
        {hasActiveFilters ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearchDraft('');
              updateUrlParams({ city: null, category: null, search: null, sort: null }, true);
            }}
          >
            {t('clearFilters')}
          </Button>
        ) : null}
      </div>

      {/* Product Grid */}
      <div className="mt-4">
        {loading ? (
          <LoadingState label={tCommon('loading')} />
        ) : error ? (
          <ErrorState
            title={t('errorTitle')}
            description={t('errorDescription')}
            retryLabel={tCommon('retry')}
            onRetry={() => void loadCatalog()}
          />
        ) : !catalog || catalog.items.length === 0 ? (
          <EmptyState
            title={t('emptyTitle')}
            description={t('emptyDescription')}
            action={
              hasActiveFilters ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearchDraft('');
                    updateUrlParams({ city: null, category: null, search: null, sort: null }, true);
                  }}
                >
                  {t('clearFilters')}
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {catalog.items.map((product) => {
                const primaryImage =
                  product.images.find((img) => img.isPrimary) ?? product.images[0];
                const displayTitle = isBn ? product.titleBn : product.title;
                const displayDesc = isBn ? product.descriptionBn : product.description;
                const displayCat = isBn ? product.category.nameBn : product.category.name;

                return (
                  <Card key={product.id} className="flex flex-col overflow-hidden">
                    <Link
                      href={`/products/${product.id}`}
                      className="block aspect-[4/3] w-full overflow-hidden bg-brand-50"
                    >
                      {primaryImage ? (
                        <img
                          src={primaryImage.url}
                          alt={displayTitle}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover transition-transform duration-200 hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-brand-700/40">
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            className="h-12 w-12"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M11 20A7 7 0 0 1 4 13C4 7 11 4 20 4c0 9-3 16-9 16Zm0 0V11"
                            />
                          </svg>
                        </div>
                      )}
                    </Link>

                    <CardHeader className="flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="brand">{displayCat}</Badge>
                        <Badge variant="neutral">{t('gradeLabel', { grade: product.grade })}</Badge>
                      </div>
                      <CardTitle className="mt-1.5 line-clamp-1">
                        <Link
                          href={`/products/${product.id}`}
                          className="hover:text-brand-800 hover:underline"
                        >
                          {displayTitle}
                        </Link>
                      </CardTitle>
                      <CardDescription className="line-clamp-2">{displayDesc}</CardDescription>
                    </CardHeader>

                    <CardContent className="flex flex-col gap-2">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <p className="text-lg font-bold text-brand-800">
                          {t('pricePerUnit', {
                            price: product.effectiveUnitPrice,
                            unit: product.unit,
                          })}
                        </p>
                        {product.discountPercent !== null ? (
                          <span className="text-xs text-ink-muted line-through">
                            ৳{product.unitPrice}
                          </span>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-muted">
                        <span>
                          {t('stockLabel', { stock: product.stockQuantity, unit: product.unit })}
                        </span>
                        <span>{t('harvestLabel', { date: product.harvestDate })}</span>
                      </div>
                    </CardContent>

                    <CardFooter>
                      <span className="truncate text-xs font-medium text-ink-muted">
                        {product.farmer.farmName ?? product.farmer.name}
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {product.cities.map((c) => (
                          <Badge key={c.id} variant="neutral">
                            {isBn ? c.nameBn : c.name}
                          </Badge>
                        ))}
                      </div>
                    </CardFooter>
                  </Card>
                );
              })}
            </div>

            {catalog.pagination.totalPages > 1 ? (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={catalog.pagination.page <= 1}
                  onClick={() =>
                    updateUrlParams({ page: String(catalog.pagination.page - 1) }, false)
                  }
                >
                  {t('previousPage')}
                </Button>

                <span className="text-sm font-medium text-ink-muted">
                  {t('pageIndicator', {
                    page: catalog.pagination.page,
                    totalPages: catalog.pagination.totalPages,
                  })}
                </span>

                <Button
                  variant="outline"
                  size="sm"
                  disabled={catalog.pagination.page >= catalog.pagination.totalPages}
                  onClick={() =>
                    updateUrlParams({ page: String(catalog.pagination.page + 1) }, false)
                  }
                >
                  {t('nextPage')}
                </Button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
