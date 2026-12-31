'use client';

import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  CatalogFilterDrawer,
  type DrawerFilterValues,
} from '@/components/catalog/catalog-filter-drawer';
import { ProductCard } from '@/components/catalog/product-card';
import { Button, EmptyState, ErrorState, Input } from '@/components/ui';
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
const SKELETON_COUNT = 6;
const PRESET_GRADES = ['A', 'B', 'Organic'] as const;
const PRESET_HARVEST_DAYS = [1, 3, 7, 14, 30] as const;

interface FilterChip {
  key: string;
  label: string;
  onRemove: () => void;
}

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

function parseNonNegativeNumber(raw: string | null): number | undefined {
  if (!raw || raw.trim() === '') return undefined;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) return undefined;
  return parsed;
}

function parseHarvestDays(raw: string | null): number | undefined {
  if (!raw || raw.trim() === '') return undefined;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 365) return undefined;
  return parsed;
}

function parseCategoriesFromParams(params: URLSearchParams): string[] {
  const rawValues = [...params.getAll('category'), ...params.getAll('categories')];
  const result: string[] = [];
  for (const entry of rawValues) {
    for (const part of entry.split(',')) {
      const trimmed = part.trim();
      if (trimmed.length > 0 && !result.includes(trimmed)) {
        result.push(trimmed);
      }
    }
  }
  return result;
}

function ProductGridSkeleton({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-label={label}
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
    >
      <span className="sr-only">{label}</span>
      {Array.from({ length: SKELETON_COUNT }).map((_, idx) => (
        <div
          key={idx}
          aria-hidden="true"
          className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface-card"
        >
          <div className="aspect-[4/3] w-full animate-pulse bg-brand-100/70" />
          <div className="flex flex-1 flex-col gap-3 p-4">
            <div className="flex gap-2">
              <div className="h-5 w-16 animate-pulse rounded-full bg-brand-100/70" />
              <div className="h-5 w-14 animate-pulse rounded-full bg-line/70" />
            </div>
            <div className="h-5 w-3/4 animate-pulse rounded bg-line/80" />
            <div className="h-6 w-1/2 animate-pulse rounded bg-brand-100/80" />
            <div className="h-4 w-2/3 animate-pulse rounded bg-line/70" />
            <div className="mt-2 h-9 w-full animate-pulse rounded-lg bg-brand-100/70" />
          </div>
        </div>
      ))}
    </div>
  );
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

  const searchParamsString = searchParams.toString();

  // Derive every filter strictly from the URL (single source of truth).
  const urlFilters = useMemo(() => {
    const params = new URLSearchParams(searchParamsString);
    const city = params.get('city')?.trim() ?? '';
    const categories = parseCategoriesFromParams(params);
    const minPriceRaw = params.get('minPrice')?.trim() ?? '';
    const maxPriceRaw = params.get('maxPrice')?.trim() ?? '';
    const minPrice = parseNonNegativeNumber(minPriceRaw);
    const maxPrice = parseNonNegativeNumber(maxPriceRaw);
    const grade = params.get('grade')?.trim() ?? '';
    const onSaleRaw = params.get('onSale')?.trim().toLowerCase() ?? '';
    const onSale = onSaleRaw === 'true' || onSaleRaw === '1';
    const harvestedWithinDays = parseHarvestDays(params.get('harvestedWithinDays'));
    const search = params.get('search')?.trim() ?? '';
    const sort = parseSort(params.get('sort'));
    const page = parsePage(params.get('page'));

    return {
      city,
      categories,
      minPriceRaw: minPrice !== undefined ? String(minPrice) : '',
      maxPriceRaw: maxPrice !== undefined ? String(maxPrice) : '',
      minPrice,
      maxPrice,
      grade,
      onSale,
      harvestedWithinDays,
      search,
      sort,
      page,
    };
  }, [searchParamsString]);

  const {
    city,
    categories: selectedCategories,
    minPriceRaw,
    maxPriceRaw,
    minPrice,
    maxPrice,
    grade,
    onSale,
    harvestedWithinDays,
    search,
    sort,
    page,
  } = urlFilters;

  // Draft input mirrors synced from URL so reload and browser Back always reflect URL values.
  const [searchDraft, setSearchDraft] = useState(search);
  const [minPriceDraft, setMinPriceDraft] = useState(minPriceRaw);
  const [maxPriceDraft, setMaxPriceDraft] = useState(maxPriceRaw);
  const [priceRangeError, setPriceRangeError] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [cities, setCities] = useState<PublicCity[]>([]);
  const [categories, setCategories] = useState<PublicCategory[]>([]);
  const [catalog, setCatalog] = useState<CatalogListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    setSearchDraft(search);
  }, [search]);

  useEffect(() => {
    setMinPriceDraft(minPriceRaw);
    setMaxPriceDraft(maxPriceRaw);
    setPriceRangeError(minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice);
  }, [minPriceRaw, maxPriceRaw, minPrice, maxPrice]);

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

  const hasValidPriceRange =
    minPrice === undefined || maxPrice === undefined || minPrice <= maxPrice;

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError(false);

    try {
      const data = await fetchCatalogProducts({
        ...(city ? { city } : {}),
        ...(selectedCategories.length > 0 ? { categories: selectedCategories } : {}),
        ...(hasValidPriceRange && minPrice !== undefined ? { minPrice } : {}),
        ...(hasValidPriceRange && maxPrice !== undefined ? { maxPrice } : {}),
        ...(grade ? { grade } : {}),
        ...(onSale ? { onSale: true } : {}),
        ...(harvestedWithinDays !== undefined ? { harvestedWithinDays } : {}),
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
  }, [
    city,
    selectedCategories,
    hasValidPriceRange,
    minPrice,
    maxPrice,
    grade,
    onSale,
    harvestedWithinDays,
    search,
    sort,
    page,
  ]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const updateUrlParams = useCallback(
    (updates: Record<string, string | null>, resetPage = true) => {
      const next = new URLSearchParams(searchParamsString);

      for (const [key, value] of Object.entries(updates)) {
        if (key === 'category') {
          next.delete('categories');
        }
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

      const nextQs = next.toString();
      if (nextQs === searchParamsString) {
        return;
      }

      // Push history entries so browser Back/Forward restores previous filter states.
      router.push(nextQs ? `${pathname}?${nextQs}` : pathname, { scroll: false });
    },
    [searchParamsString, pathname, router],
  );

  const handleClearAll = useCallback(() => {
    dispatch(setSelectedCity({ id: null, name: null }));
    setSearchDraft('');
    setMinPriceDraft('');
    setMaxPriceDraft('');
    setPriceRangeError(false);
    updateUrlParams(
      {
        city: null,
        category: null,
        categories: null,
        minPrice: null,
        maxPrice: null,
        grade: null,
        onSale: null,
        harvestedWithinDays: null,
        search: null,
        sort: null,
      },
      true,
    );
  }, [dispatch, updateUrlParams]);

  const handleDrawerApply = useCallback(
    (values: DrawerFilterValues) => {
      const matchedCity =
        cities.find(
          (c) => values.city.toLowerCase() === c.name.toLowerCase() || values.city === c.id,
        ) ?? null;
      dispatch(
        setSelectedCity(
          matchedCity ? { id: matchedCity.id, name: matchedCity.name } : { id: null, name: null },
        ),
      );

      updateUrlParams(
        {
          city: values.city || null,
          category: values.categories.length > 0 ? values.categories.join(',') : null,
          minPrice: values.minPrice || null,
          maxPrice: values.maxPrice || null,
          grade: values.grade || null,
          onSale: values.onSale ? 'true' : null,
          harvestedWithinDays: values.harvestedWithinDays || null,
        },
        true,
      );
      setDrawerOpen(false);
    },
    [cities, dispatch, updateUrlParams],
  );

  const handleDrawerReset = useCallback(() => {
    dispatch(setSelectedCity({ id: null, name: null }));
    setMinPriceDraft('');
    setMaxPriceDraft('');
    setPriceRangeError(false);
    updateUrlParams(
      {
        city: null,
        category: null,
        categories: null,
        minPrice: null,
        maxPrice: null,
        grade: null,
        onSale: null,
        harvestedWithinDays: null,
      },
      true,
    );
    setDrawerOpen(false);
  }, [dispatch, updateUrlParams]);

  const handleToggleCategory = useCallback(
    (slug: string, id?: string) => {
      const exists =
        selectedCategories.includes(slug) || (id !== undefined && selectedCategories.includes(id));
      const nextCategories = exists
        ? selectedCategories.filter((item) => item !== slug && item !== id)
        : [...selectedCategories, slug];

      updateUrlParams(
        { category: nextCategories.length > 0 ? nextCategories.join(',') : null },
        true,
      );
    },
    [selectedCategories, updateUrlParams],
  );

  const handleSearchSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    updateUrlParams({ search: searchDraft.trim() || null }, true);
  };

  const handlePriceSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const parsedMin = parseNonNegativeNumber(minPriceDraft);
    const parsedMax = parseNonNegativeNumber(maxPriceDraft);

    if (parsedMin !== undefined && parsedMax !== undefined && parsedMin > parsedMax) {
      setPriceRangeError(true);
      return;
    }

    setPriceRangeError(false);
    updateUrlParams(
      {
        minPrice: parsedMin !== undefined ? String(parsedMin) : null,
        maxPrice: parsedMax !== undefined ? String(parsedMax) : null,
      },
      true,
    );
  };

  const selectedCityObj =
    cities.find((c) => city.toLowerCase() === c.name.toLowerCase() || city === c.id) ?? null;

  const unavailableCartItems =
    cartHydrated && selectedCityObj
      ? selectUnavailableItemsForCity(cartItems, selectedCityObj.id)
      : [];

  const getCategoryLabel = useCallback(
    (slugOrId: string) => {
      const match = categories.find((cat) => cat.slug === slugOrId || cat.id === slugOrId);
      if (!match) return slugOrId;
      return isBn ? match.nameBn : match.name;
    },
    [categories, isBn],
  );

  const getGradeLabel = useCallback(
    (gradeValue: string) => {
      const lower = gradeValue.toLowerCase();
      if (lower === 'a') return t('gradeOptionA');
      if (lower === 'b') return t('gradeOptionB');
      if (lower === 'organic') return t('gradeOptionOrganic');
      return gradeValue;
    },
    [t],
  );

  const getHarvestLabel = useCallback(
    (days: number) => (days === 1 ? t('withinOneDay') : t('withinDays', { days })),
    [t],
  );

  const activeChips = useMemo<FilterChip[]>(() => {
    const chips: FilterChip[] = [];

    if (city) {
      const cityLabel = selectedCityObj
        ? isBn
          ? selectedCityObj.nameBn
          : selectedCityObj.name
        : city;
      chips.push({
        key: 'city',
        label: t('chipCity', { value: cityLabel }),
        onRemove: () => {
          dispatch(setSelectedCity({ id: null, name: null }));
          updateUrlParams({ city: null }, true);
        },
      });
    }

    for (const catSlug of selectedCategories) {
      chips.push({
        key: `cat-${catSlug}`,
        label: t('chipCategory', { value: getCategoryLabel(catSlug) }),
        onRemove: () => handleToggleCategory(catSlug),
      });
    }

    if (minPrice !== undefined) {
      chips.push({
        key: 'minPrice',
        label: t('chipMinPrice', { value: String(minPrice) }),
        onRemove: () => updateUrlParams({ minPrice: null }, true),
      });
    }

    if (maxPrice !== undefined) {
      chips.push({
        key: 'maxPrice',
        label: t('chipMaxPrice', { value: String(maxPrice) }),
        onRemove: () => updateUrlParams({ maxPrice: null }, true),
      });
    }

    if (grade) {
      chips.push({
        key: 'grade',
        label: t('chipGrade', { value: getGradeLabel(grade) }),
        onRemove: () => updateUrlParams({ grade: null }, true),
      });
    }

    if (onSale) {
      chips.push({
        key: 'onSale',
        label: t('chipOnSale'),
        onRemove: () => updateUrlParams({ onSale: null }, true),
      });
    }

    if (harvestedWithinDays !== undefined) {
      chips.push({
        key: 'harvestedWithinDays',
        label: t('chipHarvestedWithin', { value: getHarvestLabel(harvestedWithinDays) }),
        onRemove: () => updateUrlParams({ harvestedWithinDays: null }, true),
      });
    }

    if (search) {
      chips.push({
        key: 'search',
        label: t('chipSearch', { value: search }),
        onRemove: () => updateUrlParams({ search: null }, true),
      });
    }

    if (sort !== 'newest') {
      chips.push({
        key: 'sort',
        label: t('chipSort', { value: t(`sortOptions.${sort}`) }),
        onRemove: () => updateUrlParams({ sort: null }, true),
      });
    }

    return chips;
  }, [
    city,
    selectedCityObj,
    isBn,
    selectedCategories,
    minPrice,
    maxPrice,
    grade,
    onSale,
    harvestedWithinDays,
    search,
    sort,
    t,
    dispatch,
    updateUrlParams,
    getCategoryLabel,
    handleToggleCategory,
    getGradeLabel,
    getHarvestLabel,
  ]);

  const hasActiveFilters = activeChips.length > 0;
  const sidebarFilterCount =
    (city ? 1 : 0) +
    selectedCategories.length +
    (minPrice !== undefined ? 1 : 0) +
    (maxPrice !== undefined ? 1 : 0) +
    (grade ? 1 : 0) +
    (onSale ? 1 : 0) +
    (harvestedWithinDays !== undefined ? 1 : 0);

  const drawerInitialValues = useMemo<DrawerFilterValues>(
    () => ({
      city,
      categories: selectedCategories,
      minPrice: minPriceRaw,
      maxPrice: maxPriceRaw,
      grade,
      onSale,
      harvestedWithinDays: harvestedWithinDays !== undefined ? String(harvestedWithinDays) : '',
    }),
    [city, selectedCategories, minPriceRaw, maxPriceRaw, grade, onSale, harvestedWithinDays],
  );

  const hasCustomGrade =
    Boolean(grade) && !PRESET_GRADES.some((preset) => preset.toLowerCase() === grade.toLowerCase());

  const hasCustomHarvestDays =
    harvestedWithinDays !== undefined &&
    !PRESET_HARVEST_DAYS.includes(harvestedWithinDays as (typeof PRESET_HARVEST_DAYS)[number]);

  return (
    <section aria-labelledby="catalog-heading" className="min-w-0">
      <div className="flex flex-col gap-1">
        <h1 id="catalog-heading" className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          {t('sectionTitle')}
        </h1>
        <p className="text-sm text-ink-muted">{t('sectionSubtitle')}</p>
      </div>

      {/* Top Bar: Search, Sort Dropdown & Mobile Filter Drawer Trigger */}
      <div className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-line bg-surface-card p-3 sm:grid-cols-12 sm:p-4">
        <form onSubmit={handleSearchSubmit} className="flex min-w-0 items-end gap-2 sm:col-span-7">
          <div className="min-w-0 flex-1">
            <Input
              label={t('searchLabel')}
              placeholder={t('searchPlaceholder')}
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
            />
          </div>
          <Button type="submit" size="md" className="min-h-10 shrink-0">
            {t('searchButton')}
          </Button>
        </form>

        <div className="flex min-w-0 flex-col gap-1.5 sm:col-span-5">
          <label htmlFor="catalog-sort" className="text-sm font-medium text-ink">
            {t('sortLabel')}
          </label>
          <div className="flex items-center gap-2">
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

            <Button
              type="button"
              variant="outline"
              size="md"
              className="min-h-10 shrink-0 lg:hidden"
              aria-haspopup="dialog"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(true)}
            >
              {sidebarFilterCount > 0
                ? t('filtersButtonWithCount', { count: sidebarFilterCount })
                : t('filtersButton')}
            </Button>
          </div>
        </div>
      </div>

      {/* Mobile Filter Drawer (native modal <dialog> with focus trap, Escape & Apply/Reset) */}
      <CatalogFilterDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        initialValues={drawerInitialValues}
        cities={cities}
        categories={categories}
        isBn={isBn}
        onApply={handleDrawerApply}
        onReset={handleDrawerReset}
      />

      {/* Active Filter Chips + Clear All */}
      {hasActiveFilters ? (
        <div
          role="region"
          aria-label={t('activeFiltersLabel')}
          className="mt-4 flex flex-wrap items-center gap-2"
        >
          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.onRemove}
              aria-label={t('removeFilterAria', { filter: chip.label })}
              className="inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-medium text-brand-900 transition-colors hover:bg-brand-100 focus-visible:outline-2 focus-visible:outline-brand-700"
            >
              <span className="truncate">{chip.label}</span>
              <span aria-hidden="true" className="text-sm leading-none font-bold text-brand-700">
                ×
              </span>
            </button>
          ))}

          <Button type="button" variant="ghost" size="sm" onClick={handleClearAll}>
            {t('clearFilters')}
          </Button>
        </div>
      ) : null}

      {/* Main Layout: Desktop Filter Sidebar + Results */}
      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Desktop Filter Sidebar */}
        <aside
          aria-label={t('filtersTitle')}
          className="hidden min-w-0 rounded-xl border border-line bg-surface-card p-4 lg:col-span-3 lg:block"
        >
          <div className="flex items-center justify-between border-b border-line pb-3">
            <h2 className="text-base font-semibold text-ink">{t('filtersTitle')}</h2>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={handleClearAll}
                className="text-xs font-medium text-brand-700 hover:text-brand-800 hover:underline"
              >
                {t('clearFilters')}
              </button>
            ) : null}
          </div>

          <div className="mt-4 flex flex-col gap-5">
            {/* Delivery City */}
            <fieldset className="min-w-0">
              <legend className="text-sm font-medium text-ink">{t('citySelectorLabel')}</legend>
              <div className="mt-2 flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    dispatch(setSelectedCity({ id: null, name: null }));
                    updateUrlParams({ city: null }, true);
                  }}
                  aria-pressed={city === ''}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                    city === ''
                      ? 'bg-brand-700 font-medium text-white'
                      : 'border border-line bg-surface-card text-ink hover:bg-brand-50'
                  }`}
                >
                  <span>{t('allCities')}</span>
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
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                        isSelected
                          ? 'bg-brand-700 font-medium text-white'
                          : 'border border-line bg-surface-card text-ink hover:bg-brand-50'
                      }`}
                    >
                      <span className="truncate">{isBn ? c.nameBn : c.name}</span>
                      <span
                        className={`shrink-0 text-xs ${
                          isSelected ? 'text-brand-100' : 'text-ink-muted'
                        }`}
                      >
                        {t('deliveryFee', { fee: c.deliveryFee })}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Multiple Categories */}
            {categories.length > 0 ? (
              <fieldset className="min-w-0 border-t border-line pt-4">
                <legend className="text-sm font-medium text-ink">
                  {t('categoriesFilterLabel')}
                </legend>
                <div className="mt-2 flex flex-col gap-2">
                  {categories.map((cat) => {
                    const checked =
                      selectedCategories.includes(cat.slug) || selectedCategories.includes(cat.id);
                    return (
                      <label
                        key={cat.id}
                        className="flex cursor-pointer items-center gap-2.5 text-sm text-ink"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleToggleCategory(cat.slug, cat.id)}
                          className="h-4 w-4 rounded border-line text-brand-700 accent-brand-700 focus:ring-brand-600"
                        />
                        <span className="truncate">{isBn ? cat.nameBn : cat.name}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ) : null}

            {/* Price Range */}
            <form
              onSubmit={handlePriceSubmit}
              className="min-w-0 border-t border-line pt-4"
              aria-label={t('priceRangeLabel')}
            >
              <p className="text-sm font-medium text-ink">{t('priceRangeLabel')}</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <div className="min-w-0">
                  <label htmlFor="catalog-min-price" className="sr-only">
                    {t('minPriceLabel')}
                  </label>
                  <input
                    id="catalog-min-price"
                    type="number"
                    min={0}
                    step="any"
                    inputMode="decimal"
                    placeholder={t('minPricePlaceholder')}
                    value={minPriceDraft}
                    onChange={(e) => {
                      setMinPriceDraft(e.target.value);
                      if (priceRangeError) setPriceRangeError(false);
                    }}
                    className="h-9 w-full min-w-0 rounded-lg border border-line bg-surface-card px-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand-700 focus:outline-2 focus:outline-brand-600"
                  />
                </div>
                <div className="min-w-0">
                  <label htmlFor="catalog-max-price" className="sr-only">
                    {t('maxPriceLabel')}
                  </label>
                  <input
                    id="catalog-max-price"
                    type="number"
                    min={0}
                    step="any"
                    inputMode="decimal"
                    placeholder={t('maxPricePlaceholder')}
                    value={maxPriceDraft}
                    onChange={(e) => {
                      setMaxPriceDraft(e.target.value);
                      if (priceRangeError) setPriceRangeError(false);
                    }}
                    className="h-9 w-full min-w-0 rounded-lg border border-line bg-surface-card px-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand-700 focus:outline-2 focus:outline-brand-600"
                  />
                </div>
              </div>
              {priceRangeError ? (
                <p role="alert" className="mt-1.5 text-xs text-red-700">
                  {t('invalidPriceRange')}
                </p>
              ) : null}
              <Button type="submit" variant="outline" size="sm" className="mt-2.5 w-full">
                {t('applyPriceButton')}
              </Button>
            </form>

            {/* Grade */}
            <div className="min-w-0 border-t border-line pt-4">
              <label htmlFor="catalog-grade" className="block text-sm font-medium text-ink">
                {t('gradeFilterLabel')}
              </label>
              <select
                id="catalog-grade"
                value={grade}
                onChange={(e) => updateUrlParams({ grade: e.target.value || null }, true)}
                className="mt-2 h-10 w-full min-w-0 rounded-lg border border-line bg-surface-card px-3 text-sm text-ink focus:border-brand-700 focus:outline-2 focus:outline-brand-600"
              >
                <option value="">{t('allGrades')}</option>
                <option value="A">{t('gradeOptionA')}</option>
                <option value="B">{t('gradeOptionB')}</option>
                <option value="Organic">{t('gradeOptionOrganic')}</option>
                {hasCustomGrade ? <option value={grade}>{grade}</option> : null}
              </select>
            </div>

            {/* On Sale */}
            <div className="min-w-0 border-t border-line pt-4">
              <p className="text-sm font-medium text-ink">{t('onSaleFilterLabel')}</p>
              <label className="mt-2 flex cursor-pointer items-center gap-2.5 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={onSale}
                  onChange={(e) =>
                    updateUrlParams({ onSale: e.target.checked ? 'true' : null }, true)
                  }
                  className="h-4 w-4 rounded border-line text-brand-700 accent-brand-700 focus:ring-brand-600"
                />
                <span>{t('onSaleOnly')}</span>
              </label>
            </div>

            {/* Harvested Within Days */}
            <div className="min-w-0 border-t border-line pt-4">
              <label htmlFor="catalog-harvest-days" className="block text-sm font-medium text-ink">
                {t('harvestedWithinLabel')}
              </label>
              <select
                id="catalog-harvest-days"
                value={harvestedWithinDays !== undefined ? String(harvestedWithinDays) : ''}
                onChange={(e) =>
                  updateUrlParams({ harvestedWithinDays: e.target.value || null }, true)
                }
                className="mt-2 h-10 w-full min-w-0 rounded-lg border border-line bg-surface-card px-3 text-sm text-ink focus:border-brand-700 focus:outline-2 focus:outline-brand-600"
              >
                <option value="">{t('anyHarvestTime')}</option>
                {PRESET_HARVEST_DAYS.map((days) => (
                  <option key={days} value={String(days)}>
                    {getHarvestLabel(days)}
                  </option>
                ))}
                {hasCustomHarvestDays && harvestedWithinDays !== undefined ? (
                  <option value={String(harvestedWithinDays)}>
                    {getHarvestLabel(harvestedWithinDays)}
                  </option>
                ) : null}
              </select>
            </div>
          </div>
        </aside>

        {/* Results Column */}
        <div className="min-w-0 lg:col-span-9">
          <h2 className="sr-only">{t('resultsHeading')}</h2>
          {/* Warn when changing city makes cart items unavailable */}
          {selectedCityObj && unavailableCartItems.length > 0 ? (
            <div
              role="alert"
              className="mb-4 flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-amber-950">
                  {tCart('cityWarningTitle')}
                </h3>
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

          {/* Result Count */}
          <div className="mb-4 flex min-h-6 flex-wrap items-center justify-between gap-2">
            {loading ? (
              <div aria-hidden="true" className="h-4 w-36 animate-pulse rounded bg-line/80" />
            ) : (
              <p aria-live="polite" className="text-sm font-medium text-ink-muted">
                {catalog ? t('resultsCount', { count: catalog.pagination.total }) : ''}
              </p>
            )}
          </div>

          {loading ? (
            <ProductGridSkeleton label={tCommon('loading')} />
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
                  <Button variant="outline" size="sm" onClick={handleClearAll}>
                    {t('clearFilters')}
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {catalog.items.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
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
      </div>
    </section>
  );
}
