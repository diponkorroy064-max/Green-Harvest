'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/components/auth/auth-provider';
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
  LoadingState,
  type BadgeVariant,
} from '@/components/ui';
import { Link } from '@/i18n/navigation';
import {
  fetchConsumerOrders,
  type OrderStatus,
  type PaginatedOrdersResponse,
} from '@/lib/orders-api';

const ORDER_STATUS_FILTERS: readonly OrderStatus[] = [
  'PENDING',
  'CONFIRMED',
  'COLLECTED',
  'DELIVERED',
  'CANCELLED',
];

export function getStatusBadgeVariant(status: OrderStatus): BadgeVariant {
  switch (status) {
    case 'PENDING':
      return 'warning';
    case 'CONFIRMED':
    case 'COLLECTED':
      return 'brand';
    case 'DELIVERED':
      return 'success';
    case 'CANCELLED':
      return 'danger';
  }
}

function ConsumerOrdersInner() {
  const tDash = useTranslations('Dashboard');
  const tOrders = useTranslations('Orders');
  const tCommon = useTranslations('Common');
  const tCart = useTranslations('Cart');
  const { user } = useAuth();

  const [statusFilter, setStatusFilter] = useState<OrderStatus | ''>('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PaginatedOrdersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetchConsumerOrders({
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
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="brand">{tCommon('roles.CONSUMER')}</Badge>
          </div>
          <CardTitle className="mt-1 text-2xl">{tDash('consumerTitle')}</CardTitle>
          {user ? (
            <p className="text-sm font-medium text-brand-800">
              {tDash('welcome', { name: user.name })}
            </p>
          ) : null}
          <CardDescription>{tDash('consumerSubtitle')}</CardDescription>
        </CardHeader>
      </Card>

      <section aria-labelledby="consumer-orders-heading" className="mt-8">
        <h2 id="consumer-orders-heading" className="text-xl font-bold text-ink">
          {tOrders('listTitle')}
        </h2>

        <div className="mt-4 flex flex-wrap gap-2">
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

          {ORDER_STATUS_FILTERS.map((st) => {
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

        <div className="mt-5">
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
            <EmptyState
              title={tOrders('emptyTitle')}
              description={tOrders('emptyDescription')}
              action={
                <Link
                  href="/products"
                  className="inline-flex h-10 items-center justify-center rounded-lg bg-brand-700 px-4 text-sm font-medium text-white hover:bg-brand-800"
                >
                  {tCart('browseCatalog')}
                </Link>
              }
            />
          ) : (
            <div className="flex flex-col gap-3">
              {data.items.map((order) => (
                <Card key={order.id}>
                  <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-base">{order.orderNumber}</CardTitle>
                      <CardDescription>
                        {new Date(order.createdAt).toLocaleDateString()} ·{' '}
                        {tOrders('itemsCount', { count: order.items.length })}
                      </CardDescription>
                    </div>
                    <Badge variant={getStatusBadgeVariant(order.status)}>
                      {tOrders(`statuses.${order.status}`)}
                    </Badge>
                  </CardHeader>
                  <CardContent className="text-sm text-ink-muted">
                    <p className="truncate">{order.shippingAddressSnapshot}</p>
                  </CardContent>
                  <CardFooter>
                    <span className="text-base font-bold text-brand-800">৳{order.totalAmount}</span>
                    <Link
                      href={`/consumer/orders/${order.id}`}
                      className="inline-flex h-9 items-center justify-center rounded-lg border border-line bg-surface-card px-3.5 text-sm font-medium text-ink hover:bg-brand-50"
                    >
                      {tOrders('viewDetails')}
                    </Link>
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
      </section>
    </main>
  );
}

export function ConsumerOrdersView() {
  return (
    <RoleGuard allowedRoles={['CONSUMER']}>
      <ConsumerOrdersInner />
    </RoleGuard>
  );
}
