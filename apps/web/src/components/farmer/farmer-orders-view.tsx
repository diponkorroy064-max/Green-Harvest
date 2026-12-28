'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';
import { RoleGuard } from '@/components/auth/role-guard';
import { getStatusBadgeVariant } from '@/components/consumer/consumer-orders-view';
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
  LoadingState,
} from '@/components/ui';
import { fetchFarmerOrders, type PaginatedFarmerOrdersResponse } from '@/lib/farmer-api';
import type { OrderStatus } from '@/lib/orders-api';
import { FarmerNav } from './farmer-nav';

const STATUS_FILTERS: readonly OrderStatus[] = [
  'PENDING',
  'CONFIRMED',
  'COLLECTED',
  'DELIVERED',
  'CANCELLED',
];

function FarmerOrdersInner() {
  const t = useTranslations('Farmer');
  const tOrders = useTranslations('Orders');
  const tCommon = useTranslations('Common');
  const locale = useLocale();
  const isBn = locale === 'bn';

  const [statusFilter, setStatusFilter] = useState<OrderStatus | ''>('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PaginatedFarmerOrdersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetchFarmerOrders({
        ...(statusFilter ? { status: statusFilter } : {}),
        page,
        limit: 10,
      });
      setData(res);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          {t('ordersTitle')}
        </h1>
        <p className="mt-1 text-sm text-ink-muted">{t('ordersSubtitle')}</p>
      </div>

      <FarmerNav />

      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setStatusFilter('');
            setPage(1);
          }}
          aria-pressed={statusFilter === ''}
          className={`rounded-full px-3 py-1 text-sm font-medium transition-colors ${
            statusFilter === ''
              ? 'bg-brand-700 text-white'
              : 'border border-line bg-surface-card text-ink hover:bg-brand-50'
          }`}
        >
          {tOrders('allStatuses')}
        </button>

        {STATUS_FILTERS.map((st) => {
          const active = statusFilter === st;
          return (
            <button
              key={st}
              type="button"
              onClick={() => {
                setStatusFilter(st);
                setPage(1);
              }}
              aria-pressed={active}
              className={`rounded-full px-3 py-1 text-sm font-medium transition-colors ${
                active
                  ? 'bg-brand-700 text-white'
                  : 'border border-line bg-surface-card text-ink hover:bg-brand-50'
              }`}
            >
              {tOrders(`statuses.${st}`)}
            </button>
          );
        })}
      </div>

      <div className="mt-6">
        {loading ? (
          <LoadingState label={tCommon('loading')} />
        ) : error ? (
          <ErrorState
            title={tOrders('errorTitle')}
            description={tOrders('errorDescription')}
            retryLabel={tCommon('retry')}
            onRetry={() => void loadOrders()}
          />
        ) : !data || data.items.length === 0 ? (
          <EmptyState title={t('ordersEmptyTitle')} description={t('ordersEmptyDesc')} />
        ) : (
          <div className="flex flex-col gap-4">
            {data.items.map((order) => (
              <Card key={order.id}>
                <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">{order.orderNumber}</CardTitle>
                    <CardDescription>
                      {isBn ? order.cityNameBn : order.cityName} ·{' '}
                      {new Date(order.createdAt).toLocaleDateString()}
                    </CardDescription>
                  </div>
                  <Badge variant={getStatusBadgeVariant(order.status)}>
                    {tOrders(`statuses.${order.status}`)}
                  </Badge>
                </CardHeader>

                <CardContent className="flex flex-col gap-2 text-sm">
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface p-3"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-ink">{item.productTitleSnapshot}</p>
                        <p className="text-xs text-ink-muted">
                          ৳{item.unitPrice} × {item.quantity} ·{' '}
                          {t('commissionLabel', { rate: item.commissionRate })}: -৳
                          {item.commissionAmount}
                        </p>
                      </div>
                      <span className="font-bold text-ink">৳{item.lineTotal}</span>
                    </div>
                  ))}
                </CardContent>

                <CardFooter className="text-sm">
                  <span className="text-ink-muted">
                    {t('grossLabel')}: ৳{order.farmerSubtotal} · {t('commissionTotalLabel')}: -৳
                    {order.farmerCommissionTotal}
                  </span>
                  <span className="font-bold text-brand-800">
                    {t('netEarningsLabel')}: ৳{order.farmerNetEarnings}
                  </span>
                </CardFooter>
              </Card>
            ))}

            {data.pagination.totalPages > 1 ? (
              <div className="mt-4 flex items-center justify-between gap-3">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  ←
                </Button>
                <span className="text-sm text-ink-muted">
                  {page} / {data.pagination.totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= data.pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  →
                </Button>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </main>
  );
}

export function FarmerOrdersView() {
  return (
    <RoleGuard allowedRoles={['FARMER']}>
      <FarmerOrdersInner />
    </RoleGuard>
  );
}
