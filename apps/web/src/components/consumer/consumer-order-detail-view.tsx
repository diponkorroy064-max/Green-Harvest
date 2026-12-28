'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { RoleGuard } from '@/components/auth/role-guard';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ErrorState,
  Input,
  LoadingState,
} from '@/components/ui';
import { Link } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import { ApiClientError } from '@/lib/api-client';
import {
  cancelConsumerOrder,
  fetchConsumerOrderDetail,
  submitOrderItemReview,
  type PlacedOrder,
  type PlacedOrderItem,
} from '@/lib/orders-api';
import { getStatusBadgeVariant } from './consumer-orders-view';

function ItemReviewForm({
  item,
  onReviewed,
}: {
  item: PlacedOrderItem;
  onReviewed: (
    itemId: string,
    review: { id: string; rating: number; comment: string | null },
  ) => void;
}) {
  const tOrders = useTranslations('Orders');
  const tAuth = useTranslations('Auth');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const created = await submitOrderItemReview({
        orderItemId: item.id,
        rating,
        ...(comment.trim() ? { comment: comment.trim() } : {}),
      });
      onReviewed(item.id, {
        id: created.id,
        rating: created.rating,
        comment: created.comment,
      });
    } catch (err: unknown) {
      setError(err instanceof ApiClientError ? err.message : tAuth('genericError'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-3 flex flex-col gap-3 rounded-lg border border-brand-200 bg-brand-50/50 p-3"
    >
      <p className="text-xs font-semibold text-brand-900">{tOrders('reviewSectionTitle')}</p>
      {error ? (
        <p role="alert" className="text-xs font-medium text-red-600">
          {error}
        </p>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-ink">{tOrders('ratingLabel')}</span>
        <div className="flex flex-wrap gap-1.5">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setRating(value)}
              aria-pressed={rating === value}
              className={`h-8 w-8 rounded-lg text-sm font-semibold transition-colors ${
                rating === value
                  ? 'bg-brand-700 text-white'
                  : 'border border-line bg-surface-card text-ink hover:bg-brand-50'
              }`}
            >
              {value}
            </button>
          ))}
        </div>
      </div>

      <Input
        label={tOrders('commentLabel')}
        placeholder={tOrders('commentPlaceholder')}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        maxLength={1000}
      />

      <div>
        <Button type="submit" size="sm" loading={submitting}>
          {tOrders('submitReviewButton')}
        </Button>
      </div>
    </form>
  );
}

function ConsumerOrderDetailInner({ orderId }: { orderId: string }) {
  const tOrders = useTranslations('Orders');
  const tCheckout = useTranslations('Checkout');
  const tCart = useTranslations('Cart');
  const tCommon = useTranslations('Common');
  const tAuth = useTranslations('Auth');
  const locale = useLocale() as AppLocale;

  const [order, setOrder] = useState<PlacedOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [cancelNote, setCancelNote] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const loadOrder = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const detail = await fetchConsumerOrderDetail(orderId);
      setOrder(detail);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    void loadOrder();
  }, [loadOrder]);

  const handleCancel = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!order || order.status !== 'PENDING' || cancelling) {
      return;
    }

    setCancelError(null);
    setCancelling(true);
    try {
      const updated = await cancelConsumerOrder(order.id, cancelNote.trim() || undefined, locale);
      setOrder(updated);
      setCancelNote('');
    } catch (err: unknown) {
      setCancelError(err instanceof ApiClientError ? err.message : tAuth('genericError'));
    } finally {
      setCancelling(false);
    }
  };

  const handleItemReviewed = (
    itemId: string,
    review: { id: string; rating: number; comment: string | null },
  ) => {
    setOrder((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        items: prev.items.map((item) => (item.id === itemId ? { ...item, review } : item)),
      };
    });
  };

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      <Link
        href="/consumer"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-800 hover:underline"
      >
        <span aria-hidden="true">←</span>
        <span>{tOrders('backToOrders')}</span>
      </Link>

      <div className="mt-5">
        {loading ? (
          <LoadingState label={tCommon('loading')} />
        ) : error || !order ? (
          <ErrorState
            title={tOrders('errorTitle')}
            description={tOrders('errorDescription')}
            retryLabel={tCommon('retry')}
            onRetry={() => void loadOrder()}
          />
        ) : (
          <div className="flex flex-col gap-6">
            {/* Header Summary */}
            <Card>
              <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-xl">{order.orderNumber}</CardTitle>
                  <CardDescription>{new Date(order.createdAt).toLocaleString()}</CardDescription>
                </div>
                <Badge variant={getStatusBadgeVariant(order.status)}>
                  {tOrders(`statuses.${order.status}`)}
                </Badge>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 text-sm">
                <div className="rounded-lg border border-line bg-surface p-3">
                  <span className="text-xs text-ink-muted">{tCheckout('shippingToLabel')}</span>
                  <p className="mt-0.5 font-medium text-ink">{order.shippingAddressSnapshot}</p>
                </div>
                <div className="flex flex-col gap-1 border-t border-line pt-3">
                  <div className="flex justify-between">
                    <span className="text-ink-muted">{tCart('subtotal')}</span>
                    <span className="font-medium text-ink">৳{order.subtotal}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-muted">{tCart('deliveryFee')}</span>
                    <span className="font-medium text-ink">৳{order.deliveryFee}</span>
                  </div>
                  <div className="mt-1 flex justify-between border-t border-line pt-2 text-base">
                    <span className="font-semibold text-ink">{tCheckout('serverTotalLabel')}</span>
                    <span className="font-bold text-brand-800">৳{order.totalAmount}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Cancel Action — ONLY rendered when order is PENDING */}
            {order.status === 'PENDING' ? (
              <Card className="border-red-200">
                <CardHeader>
                  <CardTitle className="text-base text-red-900">
                    {tOrders('cancelSectionTitle')}
                  </CardTitle>
                  <CardDescription>{tOrders('cancelSectionHint')}</CardDescription>
                </CardHeader>
                <CardContent>
                  {cancelError ? (
                    <p role="alert" className="mb-3 text-xs font-medium text-red-600">
                      {cancelError}
                    </p>
                  ) : null}
                  <form onSubmit={handleCancel} className="flex flex-col gap-3">
                    <Input
                      label={tOrders('cancelNoteLabel')}
                      value={cancelNote}
                      onChange={(e) => setCancelNote(e.target.value)}
                      maxLength={500}
                    />
                    <div>
                      <Button type="submit" variant="danger" size="sm" loading={cancelling}>
                        {tOrders('cancelButton')}
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            ) : null}

            {/* Status Timeline */}
            <Card>
              <CardHeader>
                <CardTitle>{tOrders('timelineTitle')}</CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="relative flex flex-col gap-4 border-l-2 border-brand-200 pl-5">
                  {order.statusHistory.map((entry) => (
                    <li key={entry.id} className="relative">
                      <span
                        aria-hidden="true"
                        className="absolute -left-[25px] top-1 h-3 w-3 rounded-full bg-brand-700 ring-4 ring-surface-card"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={getStatusBadgeVariant(entry.toStatus)}>
                          {tOrders(`statuses.${entry.toStatus}`)}
                        </Badge>
                        <span className="text-xs text-ink-muted">
                          {new Date(entry.createdAt).toLocaleString()}
                        </span>
                      </div>
                      {entry.note ? (
                        <p className="mt-1 text-sm text-ink-muted">{entry.note}</p>
                      ) : null}
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>

            {/* Order Items (+ Review Action ONLY when DELIVERED and unreviewed) */}
            <Card>
              <CardHeader>
                <CardTitle>{tOrders('itemsTitle')}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {order.items.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-line bg-surface p-3.5 text-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-ink">{item.productTitleSnapshot}</p>
                        <p className="text-xs text-ink-muted">
                          ৳{item.unitPrice} × {item.quantity}
                        </p>
                      </div>
                      <span className="font-bold text-brand-800">৳{item.lineTotal}</span>
                    </div>

                    {order.status === 'DELIVERED' ? (
                      item.review ? (
                        <div className="mt-3 flex flex-col gap-1">
                          <div>
                            <Badge variant="success">
                              {tOrders('reviewedBadge', { rating: item.review.rating })}
                            </Badge>
                          </div>
                          {item.review.comment ? (
                            <p className="text-xs text-ink-muted">{item.review.comment}</p>
                          ) : null}
                        </div>
                      ) : (
                        <ItemReviewForm item={item} onReviewed={handleItemReviewed} />
                      )
                    ) : null}
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </main>
  );
}

export function ConsumerOrderDetailView({ orderId }: { orderId: string }) {
  return (
    <RoleGuard allowedRoles={['CONSUMER']}>
      <ConsumerOrderDetailInner orderId={orderId} />
    </RoleGuard>
  );
}
