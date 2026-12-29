'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';
import { RoleGuard } from '@/components/auth/role-guard';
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
import {
  approvePendingProduct,
  fetchApprovedProducts,
  fetchPendingProducts,
  rejectPendingProduct,
  toggleProductFeatured,
  type PendingProduct,
} from '@/lib/admin-api';
import { ApiClientError } from '@/lib/api-client';
import { AdminNav } from './admin-nav';

function AdminProductsInner() {
  const t = useTranslations('Admin');
  const tCommon = useTranslations('Common');
  const tOrders = useTranslations('Orders');
  const tFarmer = useTranslations('Farmer');
  const tAuth = useTranslations('Auth');
  const locale = useLocale();
  const isBn = locale === 'bn';

  const [products, setProducts] = useState<PendingProduct[]>([]);
  const [approvedProducts, setApprovedProducts] = useState<PendingProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reasonById, setReasonById] = useState<Record<string, string>>({});

  const loadPending = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const [pendingList, approvedList] = await Promise.all([
        fetchPendingProducts(),
        fetchApprovedProducts(),
      ]);
      setProducts(pendingList);
      setApprovedProducts(approvedList);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPending();
  }, [loadPending]);

  const handleApprove = async (id: string) => {
    setActionError(null);
    setBusyId(id);
    try {
      await approvePendingProduct(id);
      await loadPending();
    } catch (err: unknown) {
      setActionError(err instanceof ApiClientError ? err.message : tAuth('genericError'));
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleFeatured = async (product: PendingProduct) => {
    setActionError(null);
    setBusyId(product.id);
    try {
      const updated = await toggleProductFeatured(product.id, !product.isFeatured);
      setApprovedProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, isFeatured: updated.isFeatured } : p)),
      );
    } catch (err: unknown) {
      setActionError(err instanceof ApiClientError ? err.message : tAuth('genericError'));
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (id: string) => {
    const reason = (reasonById[id] ?? '').trim();
    if (reason.length < 3) {
      setActionError(t('reasonRequiredError'));
      return;
    }

    setActionError(null);
    setBusyId(id);
    try {
      await rejectPendingProduct(id, reason);
      setProducts((prev) => prev.filter((p) => p.id !== id));
      setReasonById((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    } catch (err: unknown) {
      setActionError(err instanceof ApiClientError ? err.message : tAuth('genericError'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          {t('pendingProductsTitle')}
        </h1>
        <p className="mt-1 text-sm text-ink-muted">{t('pendingProductsSubtitle')}</p>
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

      <div className="mt-6">
        {loading ? (
          <LoadingState label={tCommon('loading')} />
        ) : loadError ? (
          <ErrorState
            title={tOrders('errorTitle')}
            description={tOrders('errorDescription')}
            retryLabel={tCommon('retry')}
            onRetry={() => void loadPending()}
          />
        ) : products.length === 0 ? (
          <EmptyState
            title={t('pendingProductsEmptyTitle')}
            description={t('pendingProductsEmptyDesc')}
          />
        ) : (
          <div className="flex flex-col gap-4">
            {products.map((product) => {
              const isBusy = busyId === product.id;
              const displayTitle = isBn ? product.titleBn : product.title;
              const displayDesc = isBn ? product.descriptionBn : product.description;

              return (
                <Card key={product.id}>
                  <CardHeader className="flex-row flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <CardTitle>{displayTitle}</CardTitle>
                      <CardDescription>
                        ৳{product.unitPrice} / {product.unit} · {product.stockQuantity}{' '}
                        {product.unit} · {product.grade} · {product.harvestDate}
                      </CardDescription>
                    </div>
                    <Badge variant="warning">{tFarmer('productStatuses.PENDING')}</Badge>
                  </CardHeader>

                  <CardContent className="flex flex-col gap-3 text-sm">
                    <p className="text-ink-muted">{displayDesc}</p>

                    <p className="text-xs text-ink-muted">
                      <strong>{t('farmerInfoLabel')}:</strong>{' '}
                      {product.farmer.farmName ?? product.farmer.name}
                      {product.farmer.district ? ` (${product.farmer.district})` : ''} ·{' '}
                      {product.farmer.email}
                    </p>

                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant="brand">
                        {isBn ? product.category.nameBn : product.category.name}
                      </Badge>
                      {product.cities.map((c) => (
                        <Badge key={c.id} variant="neutral">
                          {isBn ? c.nameBn : c.name}
                        </Badge>
                      ))}
                    </div>

                    {product.images.length > 0 ? (
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {product.images.map((img) => (
                          <img
                            key={img.id}
                            src={img.url}
                            alt={displayTitle}
                            className="aspect-square w-full rounded-lg border border-line object-cover"
                          />
                        ))}
                      </div>
                    ) : null}

                    <Input
                      label={t('rejectReasonLabel')}
                      placeholder={t('rejectReasonPlaceholder')}
                      value={reasonById[product.id] ?? ''}
                      onChange={(e) =>
                        setReasonById((prev) => ({ ...prev, [product.id]: e.target.value }))
                      }
                      maxLength={500}
                    />
                  </CardContent>

                  <CardFooter>
                    <Button
                      variant="primary"
                      size="sm"
                      loading={isBusy}
                      disabled={busyId !== null}
                      onClick={() => void handleApprove(product.id)}
                    >
                      {t('approveButton')}
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      loading={isBusy}
                      disabled={busyId !== null}
                      onClick={() => void handleReject(product.id)}
                    >
                      {t('rejectButton')}
                    </Button>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Approved Products — Featured Toggle */}
      <section className="mt-10 border-t border-line pt-8">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-ink">
            {t('approvedProductsTitle')}
          </h2>
          <p className="mt-1 text-sm text-ink-muted">{t('approvedProductsSubtitle')}</p>
        </div>

        <div className="mt-4">
          {approvedProducts.length === 0 ? (
            <EmptyState
              title={t('approvedProductsEmpty')}
              description={t('approvedProductsSubtitle')}
            />
          ) : (
            <div className="flex flex-col gap-3">
              {approvedProducts.map((product) => {
                const isBusy = busyId === product.id;
                const displayTitle = isBn ? product.titleBn : product.title;

                return (
                  <Card key={product.id}>
                    <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <CardTitle className="text-base">{displayTitle}</CardTitle>
                        <CardDescription>
                          ৳{product.unitPrice} / {product.unit} ·{' '}
                          {product.farmer.farmName ?? product.farmer.name}
                          {product.discountPercent !== null
                            ? ` · ${product.discountPercent}% off`
                            : ''}
                        </CardDescription>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {product.isFeatured ? (
                          <Badge variant="brand">{t('featuredBadge')}</Badge>
                        ) : null}
                        <Button
                          variant={product.isFeatured ? 'outline' : 'primary'}
                          size="sm"
                          loading={isBusy}
                          disabled={busyId !== null}
                          onClick={() => void handleToggleFeatured(product)}
                        >
                          {product.isFeatured ? t('removeFeaturedButton') : t('markFeaturedButton')}
                        </Button>
                      </div>
                    </CardHeader>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

export function AdminProductsView() {
  return (
    <RoleGuard allowedRoles={['ADMIN']}>
      <AdminProductsInner />
    </RoleGuard>
  );
}
