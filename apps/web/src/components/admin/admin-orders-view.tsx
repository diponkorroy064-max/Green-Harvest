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
  Input,
  LoadingState,
} from '@/components/ui';
import type { AppLocale } from '@/i18n/routing';
import {
  adminUpdateOrderStatus,
  fetchAdminOrders,
  type PaginatedAdminOrdersResponse,
} from '@/lib/admin-api';
import { ApiClientError } from '@/lib/api-client';
import { fetchPublicCities, type PublicCity } from '@/lib/catalog-api';
import type { OrderStatus } from '@/lib/orders-api';
import { AdminNav } from './admin-nav';

const STATUS_FILTERS: readonly OrderStatus[] = [
  'PENDING',
  'CONFIRMED',
  'COLLECTED',
  'DELIVERED',
  'CANCELLED',
];

const NEXT_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['COLLECTED', 'CANCELLED'],
  COLLECTED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

function AdminOrdersInner() {
  const t = useTranslations('Admin');
  const tOrders = useTranslations('Orders');
  const tCatalog = useTranslations('Catalog');
  const tCommon = useTranslations('Common');
  const tAuth = useTranslations('Auth');
  const locale = useLocale() as AppLocale;
  const isBn = locale === 'bn';

  const [cities, setCities] = useState<PublicCity[]>([]);
  const [cityId, setCityId] = useState('');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | ''>('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PaginatedAdminOrdersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [noteById, setNoteById] = useState<Record<string, string>>({});

  useEffect(() => {
    fetchPublicCities()
      .then(setCities)
      .catch(() => undefined);
  }, []);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const res = await fetchAdminOrders({
        ...(cityId ? { cityId } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
        page,
        limit: 10,
      });
      setData(res);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [cityId, statusFilter, page]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const handleTransition = async (orderId: string, nextStatus: OrderStatus) => {
    setActionError(null);
    setBusyId(orderId);
    try {
      await adminUpdateOrderStatus(orderId, nextStatus, noteById[orderId]?.trim(), locale);
      await loadOrders();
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
          {t('ordersTitle')}
        </h1>
        <p className="mt-1 text-sm text-ink-muted">{t('ordersSubtitle')}</p>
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

      {/* City & Status Filters */}
      <div className="mt-5 flex flex-col gap-3 rounded-xl border border-line bg-surface-card p-4 sm:flex-row sm:items-end">
        <div className="flex flex-col gap-1.5 sm:w-56">
          <label htmlFor="admin-order-city" className="text-sm font-medium text-ink">
            {t('filterByCityLabel')}
          </label>
          <select
            id="admin-order-city"
            value={cityId}
            onChange={(e) => {
              setCityId(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-line bg-surface-card px-3 text-sm text-ink"
          >
            <option value="">{tCatalog('allCities')}</option>
            {cities.map((c) => (
              <option key={c.id} value={c.id}>
                {isBn ? c.nameBn : c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setStatusFilter('');
              setPage(1);
            }}
            className={`rounded-full px-3 py-1 text-sm font-medium ${
              statusFilter === ''
                ? 'bg-brand-700 text-white'
                : 'border border-line bg-surface text-ink hover:bg-brand-50'
            }`}
          >
            {tOrders('allStatuses')}
          </button>
          {STATUS_FILTERS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setStatusFilter(st);
                setPage(1);
              }}
              className={`rounded-full px-3 py-1 text-sm font-medium ${
                statusFilter === st
                  ? 'bg-brand-700 text-white'
                  : 'border border-line bg-surface text-ink hover:bg-brand-50'
              }`}
            >
              {tOrders(`statuses.${st}`)}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6">
        {loading ? (
          <LoadingState label={tCommon('loading')} />
        ) : loadError ? (
          <ErrorState
            title={tOrders('errorTitle')}
            description={tOrders('errorDescription')}
            retryLabel={tCommon('retry')}
            onRetry={() => void loadOrders()}
          />
        ) : !data || data.items.length === 0 ? (
          <EmptyState title={tOrders('emptyTitle')} description={tOrders('emptyDescription')} />
        ) : (
          <div className="flex flex-col gap-4">
            {data.items.map((order) => {
              const allowedNext = NEXT_TRANSITIONS[order.status];
              const isBusy = busyId === order.id;

              return (
                <Card key={order.id}>
                  <CardHeader className="flex-row flex-wrap items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-base">{order.orderNumber}</CardTitle>
                      <CardDescription>
                        {order.consumer.name} ({order.consumer.email}) · ৳{order.totalAmount}
                      </CardDescription>
                    </div>
                    <Badge variant={getStatusBadgeVariant(order.status)}>
                      {tOrders(`statuses.${order.status}`)}
                    </Badge>
                  </CardHeader>

                  <CardContent className="flex flex-col gap-3 text-sm">
                    <p className="text-ink-muted">{order.shippingAddressSnapshot}</p>
                    <div className="flex flex-wrap gap-2 text-xs text-ink-muted">
                      {order.items.map((item) => (
                        <Badge key={item.id} variant="neutral">
                          {item.productTitleSnapshot} × {item.quantity} (৳{item.lineTotal})
                        </Badge>
                      ))}
                    </div>

                    {allowedNext.length > 0 ? (
                      <Input
                        label={t('statusNoteLabel')}
                        value={noteById[order.id] ?? ''}
                        onChange={(e) =>
                          setNoteById((prev) => ({ ...prev, [order.id]: e.target.value }))
                        }
                        maxLength={500}
                      />
                    ) : null}
                  </CardContent>

                  {allowedNext.length > 0 ? (
                    <CardFooter>
                      <div className="flex flex-wrap gap-2">
                        {allowedNext.map((nextStatus) => (
                          <Button
                            key={nextStatus}
                            variant={nextStatus === 'CANCELLED' ? 'danger' : 'primary'}
                            size="sm"
                            loading={isBusy}
                            disabled={busyId !== null}
                            onClick={() => void handleTransition(order.id, nextStatus)}
                          >
                            {t('transitionTo', { status: tOrders(`statuses.${nextStatus}`) })}
                          </Button>
                        ))}
                      </div>
                    </CardFooter>
                  ) : null}
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}

export function AdminOrdersView() {
  return (
    <RoleGuard allowedRoles={['ADMIN']}>
      <AdminOrdersInner />
    </RoleGuard>
  );
}
