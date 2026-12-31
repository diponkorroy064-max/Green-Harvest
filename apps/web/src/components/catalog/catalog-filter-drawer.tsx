'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui';
import type { PublicCategory, PublicCity } from '@/lib/catalog-api';

const PRESET_GRADES = ['A', 'B', 'Organic'] as const;
const PRESET_HARVEST_DAYS = [1, 3, 7, 14, 30] as const;

export interface DrawerFilterValues {
  city: string;
  categories: string[];
  minPrice: string;
  maxPrice: string;
  grade: string;
  onSale: boolean;
  harvestedWithinDays: string;
}

export interface CatalogFilterDrawerProps {
  open: boolean;
  onClose: () => void;
  initialValues: DrawerFilterValues;
  cities: PublicCity[];
  categories: PublicCategory[];
  isBn: boolean;
  onApply: (values: DrawerFilterValues) => void;
  onReset: () => void;
}

function parseNonNegative(raw: string): number | undefined {
  if (raw.trim() === '') return undefined;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) return undefined;
  return parsed;
}

export function CatalogFilterDrawer({
  open,
  onClose,
  initialValues,
  cities,
  categories,
  isBn,
  onApply,
  onReset,
}: CatalogFilterDrawerProps) {
  const t = useTranslations('Catalog');
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  const [draft, setDraft] = useState<DrawerFilterValues>(initialValues);
  const [priceError, setPriceError] = useState(false);

  // Sync draft state from current URL filters each time the drawer opens.
  useEffect(() => {
    if (open) {
      setDraft(initialValues);
      setPriceError(false);
    }
  }, [open, initialValues]);

  // Open/close native modal <dialog> (provides focus trap, inert background, Escape & focus return).
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    dialog.setAttribute('closedby', 'any');

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Progressive fallback for browsers without native closedby="any" (light dismiss on backdrop).
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) {
      return;
    }

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    const handlePointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e) && dialog.open) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, []);

  const toggleCategory = (slug: string, id: string) => {
    setDraft((prev) => {
      const exists = prev.categories.includes(slug) || prev.categories.includes(id);
      const next = exists
        ? prev.categories.filter((item) => item !== slug && item !== id)
        : [...prev.categories, slug];
      return { ...prev, categories: next };
    });
  };

  const handleApply = (e?: FormEvent<HTMLFormElement>) => {
    if (e) e.preventDefault();
    const min = parseNonNegative(draft.minPrice);
    const max = parseNonNegative(draft.maxPrice);

    if (min !== undefined && max !== undefined && min > max) {
      setPriceError(true);
      return;
    }

    setPriceError(false);
    onApply({
      ...draft,
      minPrice: min !== undefined ? String(min) : '',
      maxPrice: max !== undefined ? String(max) : '',
    });
  };

  const handleReset = () => {
    setPriceError(false);
    onReset();
  };

  const hasCustomGrade =
    Boolean(draft.grade) &&
    !PRESET_GRADES.some((preset) => preset.toLowerCase() === draft.grade.toLowerCase());

  const parsedHarvestDays = Number(draft.harvestedWithinDays);
  const hasCustomHarvestDays =
    draft.harvestedWithinDays !== '' &&
    Number.isInteger(parsedHarvestDays) &&
    !PRESET_HARVEST_DAYS.includes(parsedHarvestDays as (typeof PRESET_HARVEST_DAYS)[number]);

  const getHarvestLabel = (days: number) =>
    days === 1 ? t('withinOneDay') : t('withinDays', { days });

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      className="m-0 h-dvh max-h-dvh w-[min(22rem,100vw)] max-w-full overflow-hidden border-r border-line bg-surface-card p-0 text-ink shadow-2xl backdrop:bg-black/45 open:flex open:flex-col"
    >
      {/* Sticky Drawer Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-line px-4 py-3">
        <h2 id={titleId} className="text-base font-semibold text-ink">
          {t('filtersTitle')}
        </h2>
        <button
          type="button"
          autoFocus
          onClick={() => dialogRef.current?.close()}
          aria-label={t('closeFiltersAria')}
          className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-brand-50 hover:text-ink focus-visible:outline-2 focus-visible:outline-brand-700"
        >
          <span aria-hidden="true" className="text-xl leading-none">
            ×
          </span>
        </button>
      </div>

      {/* Scrollable Filter Body */}
      <form
        id="mobile-catalog-filters-form"
        onSubmit={handleApply}
        className="flex-1 overflow-y-auto px-4 py-4"
      >
        <div className="flex flex-col gap-5">
          {/* Delivery City */}
          <fieldset className="min-w-0">
            <legend className="text-sm font-medium text-ink">{t('citySelectorLabel')}</legend>
            <div className="mt-2 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setDraft((prev) => ({ ...prev, city: '' }))}
                aria-pressed={draft.city === ''}
                className={`flex min-h-11 w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                  draft.city === ''
                    ? 'bg-brand-700 font-medium text-white'
                    : 'border border-line bg-surface-card text-ink hover:bg-brand-50'
                }`}
              >
                <span>{t('allCities')}</span>
              </button>

              {cities.map((c) => {
                const isSelected =
                  draft.city.toLowerCase() === c.name.toLowerCase() || draft.city === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, city: c.name }))}
                    aria-pressed={isSelected}
                    className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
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
              <legend className="text-sm font-medium text-ink">{t('categoriesFilterLabel')}</legend>
              <div className="mt-2 flex flex-col gap-1">
                {categories.map((cat) => {
                  const checked =
                    draft.categories.includes(cat.slug) || draft.categories.includes(cat.id);
                  return (
                    <label
                      key={cat.id}
                      className="flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-1 text-sm text-ink hover:bg-brand-50/60"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCategory(cat.slug, cat.id)}
                        className="h-5 w-5 rounded border-line text-brand-700 accent-brand-700 focus:ring-brand-600"
                      />
                      <span className="truncate">{isBn ? cat.nameBn : cat.name}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ) : null}

          {/* Price Range */}
          <fieldset className="min-w-0 border-t border-line pt-4">
            <legend className="text-sm font-medium text-ink">{t('priceRangeLabel')}</legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <div className="min-w-0">
                <label htmlFor="drawer-min-price" className="sr-only">
                  {t('minPriceLabel')}
                </label>
                <input
                  id="drawer-min-price"
                  type="number"
                  min={0}
                  step="any"
                  inputMode="decimal"
                  placeholder={t('minPricePlaceholder')}
                  value={draft.minPrice}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, minPrice: e.target.value }));
                    if (priceError) setPriceError(false);
                  }}
                  className="h-11 w-full min-w-0 rounded-lg border border-line bg-surface-card px-3 text-sm text-ink placeholder:text-ink-muted focus:border-brand-700 focus:outline-2 focus:outline-brand-600"
                />
              </div>
              <div className="min-w-0">
                <label htmlFor="drawer-max-price" className="sr-only">
                  {t('maxPriceLabel')}
                </label>
                <input
                  id="drawer-max-price"
                  type="number"
                  min={0}
                  step="any"
                  inputMode="decimal"
                  placeholder={t('maxPricePlaceholder')}
                  value={draft.maxPrice}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, maxPrice: e.target.value }));
                    if (priceError) setPriceError(false);
                  }}
                  className="h-11 w-full min-w-0 rounded-lg border border-line bg-surface-card px-3 text-sm text-ink placeholder:text-ink-muted focus:border-brand-700 focus:outline-2 focus:outline-brand-600"
                />
              </div>
            </div>
            {priceError ? (
              <p role="alert" className="mt-1.5 text-xs text-red-700">
                {t('invalidPriceRange')}
              </p>
            ) : null}
          </fieldset>

          {/* Grade */}
          <div className="min-w-0 border-t border-line pt-4">
            <label htmlFor="drawer-grade" className="block text-sm font-medium text-ink">
              {t('gradeFilterLabel')}
            </label>
            <select
              id="drawer-grade"
              value={draft.grade}
              onChange={(e) => setDraft((prev) => ({ ...prev, grade: e.target.value }))}
              className="mt-2 h-11 w-full min-w-0 rounded-lg border border-line bg-surface-card px-3 text-sm text-ink focus:border-brand-700 focus:outline-2 focus:outline-brand-600"
            >
              <option value="">{t('allGrades')}</option>
              <option value="A">{t('gradeOptionA')}</option>
              <option value="B">{t('gradeOptionB')}</option>
              <option value="Organic">{t('gradeOptionOrganic')}</option>
              {hasCustomGrade ? <option value={draft.grade}>{draft.grade}</option> : null}
            </select>
          </div>

          {/* On Sale */}
          <div className="min-w-0 border-t border-line pt-4">
            <p className="text-sm font-medium text-ink">{t('onSaleFilterLabel')}</p>
            <label className="mt-2 flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-1 text-sm text-ink hover:bg-brand-50/60">
              <input
                type="checkbox"
                checked={draft.onSale}
                onChange={(e) => setDraft((prev) => ({ ...prev, onSale: e.target.checked }))}
                className="h-5 w-5 rounded border-line text-brand-700 accent-brand-700 focus:ring-brand-600"
              />
              <span>{t('onSaleOnly')}</span>
            </label>
          </div>

          {/* Harvested Within Days */}
          <div className="min-w-0 border-t border-line pt-4">
            <label htmlFor="drawer-harvest-days" className="block text-sm font-medium text-ink">
              {t('harvestedWithinLabel')}
            </label>
            <select
              id="drawer-harvest-days"
              value={draft.harvestedWithinDays}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, harvestedWithinDays: e.target.value }))
              }
              className="mt-2 h-11 w-full min-w-0 rounded-lg border border-line bg-surface-card px-3 text-sm text-ink focus:border-brand-700 focus:outline-2 focus:outline-brand-600"
            >
              <option value="">{t('anyHarvestTime')}</option>
              {PRESET_HARVEST_DAYS.map((days) => (
                <option key={days} value={String(days)}>
                  {getHarvestLabel(days)}
                </option>
              ))}
              {hasCustomHarvestDays ? (
                <option value={draft.harvestedWithinDays}>
                  {getHarvestLabel(parsedHarvestDays)}
                </option>
              ) : null}
            </select>
          </div>
        </div>
      </form>

      {/* Sticky Drawer Footer: Reset & Apply */}
      <div className="flex shrink-0 items-center gap-2 border-t border-line bg-surface-card px-4 py-3">
        <Button
          type="button"
          variant="outline"
          size="md"
          className="min-h-11 flex-1"
          onClick={handleReset}
        >
          {t('resetFilters')}
        </Button>
        <Button
          type="submit"
          form="mobile-catalog-filters-form"
          variant="primary"
          size="md"
          className="min-h-11 flex-1"
        >
          {t('applyFilters')}
        </Button>
      </div>
    </dialog>
  );
}
