'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { RoleGuard } from '@/components/auth/role-guard';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  LoadingState,
} from '@/components/ui';
import {
  adminCreateCategory,
  adminCreateCity,
  adminDeactivateCategory,
  adminDeactivateCity,
  adminUpdateCity,
} from '@/lib/admin-api';
import { ApiClientError } from '@/lib/api-client';
import {
  fetchPublicCategories,
  fetchPublicCities,
  type PublicCategory,
  type PublicCity,
} from '@/lib/catalog-api';
import { AdminNav } from './admin-nav';

function AdminSettingsInner() {
  const t = useTranslations('Admin');
  const tCommon = useTranslations('Common');
  const tAuth = useTranslations('Auth');
  const locale = useLocale();
  const isBn = locale === 'bn';

  const [cities, setCities] = useState<PublicCity[]>([]);
  const [categories, setCategories] = useState<PublicCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);

  // New city
  const [cityName, setCityName] = useState('');
  const [cityNameBn, setCityNameBn] = useState('');
  const [cityFee, setCityFee] = useState('');
  const [feeEdits, setFeeEdits] = useState<Record<string, string>>({});

  // New category
  const [catName, setCatName] = useState('');
  const [catNameBn, setCatNameBn] = useState('');
  const [catSlug, setCatSlug] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cityList, categoryList] = await Promise.all([
        fetchPublicCities(),
        fetchPublicCategories(),
      ]);
      setCities(cityList);
      setCategories(categoryList);
      setFeeEdits(Object.fromEntries(cityList.map((c) => [c.id, c.deliveryFee])));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleAddCity = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setActionError(null);
    try {
      await adminCreateCity({
        name: cityName.trim(),
        nameBn: cityNameBn.trim(),
        deliveryFee: Number(cityFee),
      });
      setCityName('');
      setCityNameBn('');
      setCityFee('');
      await loadAll();
    } catch (err: unknown) {
      setActionError(err instanceof ApiClientError ? err.message : tAuth('genericError'));
    }
  };

  const handleUpdateCityFee = async (id: string) => {
    setActionError(null);
    try {
      await adminUpdateCity(id, { deliveryFee: Number(feeEdits[id]) });
      await loadAll();
    } catch (err: unknown) {
      setActionError(err instanceof ApiClientError ? err.message : tAuth('genericError'));
    }
  };

  const handleDeactivateCity = async (id: string) => {
    setActionError(null);
    try {
      await adminDeactivateCity(id);
      await loadAll();
    } catch (err: unknown) {
      setActionError(err instanceof ApiClientError ? err.message : tAuth('genericError'));
    }
  };

  const handleAddCategory = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setActionError(null);
    try {
      await adminCreateCategory({
        name: catName.trim(),
        nameBn: catNameBn.trim(),
        slug: catSlug.trim().toLowerCase(),
      });
      setCatName('');
      setCatNameBn('');
      setCatSlug('');
      await loadAll();
    } catch (err: unknown) {
      setActionError(err instanceof ApiClientError ? err.message : tAuth('genericError'));
    }
  };

  const handleDeactivateCategory = async (id: string) => {
    setActionError(null);
    try {
      await adminDeactivateCategory(id);
      await loadAll();
    } catch (err: unknown) {
      setActionError(err instanceof ApiClientError ? err.message : tAuth('genericError'));
    }
  };

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          {t('settingsTitle')}
        </h1>
        <p className="mt-1 text-sm text-ink-muted">{t('settingsSubtitle')}</p>
      </div>

      <AdminNav />

      {actionError ? (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {actionError}
        </div>
      ) : null}

      {loading ? (
        <div className="mt-6">
          <LoadingState label={tCommon('loading')} />
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Cities */}
          <Card>
            <CardHeader>
              <CardTitle>{t('citiesTitle')}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <form
                onSubmit={handleAddCity}
                className="flex flex-col gap-3 rounded-lg bg-surface p-3"
              >
                <Input
                  label={t('nameEnLabel')}
                  value={cityName}
                  onChange={(e) => setCityName(e.target.value)}
                  required
                />
                <Input
                  label={t('nameBnLabel')}
                  value={cityNameBn}
                  onChange={(e) => setCityNameBn(e.target.value)}
                  required
                />
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  label={t('deliveryFeeLabel')}
                  value={cityFee}
                  onChange={(e) => setCityFee(e.target.value)}
                  required
                />
                <Button type="submit" size="sm">
                  {t('addCityButton')}
                </Button>
              </form>

              <div className="flex flex-col gap-2">
                {cities.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line p-3 text-sm"
                  >
                    <span className="font-semibold text-ink">{isBn ? c.nameBn : c.name}</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={feeEdits[c.id] ?? c.deliveryFee}
                        onChange={(e) =>
                          setFeeEdits((prev) => ({ ...prev, [c.id]: e.target.value }))
                        }
                        className="h-8 w-24 rounded-md border border-line px-2 text-xs text-ink"
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void handleUpdateCityFee(c.id)}
                      >
                        {t('updateFeeButton')}
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => void handleDeactivateCity(c.id)}
                      >
                        {t('deactivateButton')}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Categories */}
          <Card>
            <CardHeader>
              <CardTitle>{t('categoriesTitle')}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <form
                onSubmit={handleAddCategory}
                className="flex flex-col gap-3 rounded-lg bg-surface p-3"
              >
                <Input
                  label={t('nameEnLabel')}
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  required
                />
                <Input
                  label={t('nameBnLabel')}
                  value={catNameBn}
                  onChange={(e) => setCatNameBn(e.target.value)}
                  required
                />
                <Input
                  label={t('slugLabel')}
                  value={catSlug}
                  onChange={(e) => setCatSlug(e.target.value)}
                  required
                />
                <Button type="submit" size="sm">
                  {t('addCategoryButton')}
                </Button>
              </form>

              <div className="flex flex-col gap-2">
                {categories.map((cat) => (
                  <div
                    key={cat.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line p-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-ink">{isBn ? cat.nameBn : cat.name}</p>
                      <p className="text-xs text-ink-muted">{cat.slug}</p>
                    </div>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => void handleDeactivateCategory(cat.id)}
                    >
                      {t('deactivateButton')}
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </main>
  );
}

export function AdminSettingsView() {
  return (
    <RoleGuard allowedRoles={['ADMIN']}>
      <AdminSettingsInner />
    </RoleGuard>
  );
}
