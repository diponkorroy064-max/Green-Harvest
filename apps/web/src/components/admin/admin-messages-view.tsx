'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';
import { AdminNav } from '@/components/admin/admin-nav';
import { RoleGuard } from '@/components/auth/role-guard';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/ui';
import {
  fetchAdminContactMessage,
  fetchAdminContactMessages,
  resolveAdminContactMessage,
  type AdminContactMessage,
  type ContactMessageStatus,
  type PaginatedAdminContactMessagesResponse,
} from '@/lib/admin-api';
import { ApiClientError } from '@/lib/api-client';

const PAGE_LIMIT = 10;

export function AdminMessagesView() {
  const t = useTranslations('Admin');
  const tDashboard = useTranslations('Dashboard');
  const tCatalog = useTranslations('Catalog');
  const tCommon = useTranslations('Common');
  const locale = useLocale();

  const [statusFilter, setStatusFilter] = useState<ContactMessageStatus | ''>('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PaginatedAdminContactMessagesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedMessage, setSelectedMessage] = useState<AdminContactMessage | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const loadMessages = useCallback(async () => {
    setLoading(true);
    setError(false);

    try {
      const response = await fetchAdminContactMessages({
        ...(statusFilter ? { status: statusFilter } : {}),
        page,
        limit: PAGE_LIMIT,
      });
      setData(response);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page]);

  useEffect(() => {
    void loadMessages();
  }, [loadMessages]);

  const handleReadMessage = async (id: string) => {
    setSelectedId(id);
    setDetailLoading(true);
    setFeedback(null);

    try {
      const detail = await fetchAdminContactMessage(id);
      setSelectedMessage(detail);
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiClientError ? err.message : t('messagesLoadError'),
      });
    } finally {
      setDetailLoading(false);
    }
  };

  const handleResolve = async (id: string) => {
    setResolvingId(id);
    setFeedback(null);

    try {
      const updated = await resolveAdminContactMessage(id);
      if (selectedMessage?.id === id) {
        setSelectedMessage(updated);
      }
      setFeedback({ type: 'success', text: t('messagesResolvedSuccess') });
      await loadMessages();
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiClientError ? err.message : t('messagesResolveError'),
      });
    } finally {
      setResolvingId(null);
    }
  };

  const formatDate = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  return (
    <RoleGuard allowedRoles={['ADMIN']}>
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {tDashboard('adminTitle')}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">{t('messagesSubtitle')}</p>
        </div>

        <AdminNav />

        {feedback ? (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`mt-4 rounded-xl border px-4 py-3 text-sm font-medium ${
              feedback.type === 'error'
                ? 'border-red-300 bg-red-50 text-red-900'
                : 'border-brand-300 bg-brand-50 text-brand-900'
            }`}
          >
            {feedback.text}
          </div>
        ) : null}

        {/* Status Filter */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div
            role="group"
            aria-label={t('messagesStatusFilterLabel')}
            className="flex flex-wrap items-center gap-2"
          >
            {(['', 'NEW', 'RESOLVED'] as const).map((st) => {
              const active = statusFilter === st;
              const label =
                st === ''
                  ? t('messagesFilterAll')
                  : st === 'NEW'
                    ? t('messagesStatusNew')
                    : t('messagesStatusResolved');
              return (
                <button
                  key={st || 'all'}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setStatusFilter(st);
                    setPage(1);
                    setSelectedId(null);
                    setSelectedMessage(null);
                  }}
                  className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-brand-700 text-white'
                      : 'border border-line bg-surface-card text-ink hover:bg-brand-50'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {data ? (
            <p className="text-sm text-ink-muted">
              {t('messagesTotalCount', { count: data.pagination.total })}
            </p>
          ) : null}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Messages List */}
          <div className="min-w-0 lg:col-span-7">
            {loading ? (
              <LoadingState label={tCommon('loading')} />
            ) : error ? (
              <ErrorState
                title={t('messagesLoadError')}
                description={t('messagesLoadError')}
                retryLabel={tCommon('retry')}
                onRetry={() => void loadMessages()}
              />
            ) : !data || data.items.length === 0 ? (
              <EmptyState title={t('messagesEmptyTitle')} description={t('messagesEmptyDesc')} />
            ) : (
              <>
                <div className="flex flex-col gap-3">
                  {data.items.map((item) => {
                    const isSelected = selectedId === item.id;
                    return (
                      <Card
                        key={item.id}
                        className={isSelected ? 'border-brand-700 ring-1 ring-brand-600' : ''}
                      >
                        <CardHeader>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge variant={item.status === 'NEW' ? 'warning' : 'success'}>
                                {item.status === 'NEW'
                                  ? t('messagesStatusNew')
                                  : t('messagesStatusResolved')}
                              </Badge>
                              {item.isMasked ? (
                                <Badge variant="neutral">{t('messagesMaskedBadge')}</Badge>
                              ) : null}
                            </div>
                            <span className="text-xs text-ink-muted">
                              {formatDate(item.createdAt)}
                            </span>
                          </div>
                          <CardTitle className="mt-1">{item.subject}</CardTitle>
                          <CardDescription>
                            {item.name} · {item.email}
                          </CardDescription>
                        </CardHeader>

                        <CardContent className="flex flex-wrap items-center justify-between gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => void handleReadMessage(item.id)}
                          >
                            {t('messagesReadButton')}
                          </Button>

                          {item.status === 'NEW' ? (
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              disabled={resolvingId === item.id}
                              onClick={() => void handleResolve(item.id)}
                            >
                              {t('messagesMarkResolvedButton')}
                            </Button>
                          ) : null}
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>

                {data.pagination.totalPages > 1 ? (
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={data.pagination.page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      {tCatalog('previousPage')}
                    </Button>
                    <span className="text-sm font-medium text-ink-muted">
                      {tCatalog('pageIndicator', {
                        page: data.pagination.page,
                        totalPages: data.pagination.totalPages,
                      })}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={data.pagination.page >= data.pagination.totalPages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      {tCatalog('nextPage')}
                    </Button>
                  </div>
                ) : null}
              </>
            )}
          </div>

          {/* Selected Message Detail */}
          <aside
            aria-label={t('messagesDetailTitle')}
            className="min-w-0 rounded-xl border border-line bg-surface-card p-5 lg:col-span-5"
          >
            <h2 className="text-lg font-semibold text-ink">{t('messagesDetailTitle')}</h2>

            {detailLoading ? (
              <div className="mt-4">
                <LoadingState label={tCommon('loading')} />
              </div>
            ) : !selectedMessage ? (
              <p className="mt-3 text-sm text-ink-muted">{t('messagesSelectPrompt')}</p>
            ) : (
              <div className="mt-4 flex flex-col gap-3 text-sm">
                {selectedMessage.isMasked ? (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                    {t('messagesMaskedNotice')}
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant={selectedMessage.status === 'NEW' ? 'warning' : 'success'}>
                    {selectedMessage.status === 'NEW'
                      ? t('messagesStatusNew')
                      : t('messagesStatusResolved')}
                  </Badge>
                  <span className="text-xs text-ink-muted">
                    {formatDate(selectedMessage.createdAt)}
                  </span>
                </div>

                <div>
                  <p className="text-xs font-medium text-ink-muted">{t('messagesSubjectLabel')}</p>
                  <p className="mt-0.5 font-semibold text-ink">{selectedMessage.subject}</p>
                </div>

                <dl className="grid grid-cols-1 gap-2 border-y border-line py-3">
                  <div>
                    <dt className="text-xs font-medium text-ink-muted">
                      {t('messagesSenderLabel')}
                    </dt>
                    <dd className="text-ink">{selectedMessage.name}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-ink-muted">
                      {t('messagesEmailLabel')}
                    </dt>
                    <dd className="break-all text-ink">{selectedMessage.email}</dd>
                  </div>
                  {selectedMessage.phone ? (
                    <div>
                      <dt className="text-xs font-medium text-ink-muted">
                        {t('messagesPhoneLabel')}
                      </dt>
                      <dd className="text-ink">{selectedMessage.phone}</dd>
                    </div>
                  ) : null}
                </dl>

                <div>
                  <p className="text-xs font-medium text-ink-muted">{t('messagesBodyLabel')}</p>
                  <p className="mt-1 whitespace-pre-wrap leading-relaxed text-ink">
                    {selectedMessage.message}
                  </p>
                </div>

                {selectedMessage.status === 'NEW' ? (
                  <div className="pt-2">
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={resolvingId === selectedMessage.id}
                      onClick={() => void handleResolve(selectedMessage.id)}
                    >
                      {t('messagesMarkResolvedButton')}
                    </Button>
                  </div>
                ) : null}
              </div>
            )}
          </aside>
        </div>
      </main>
    </RoleGuard>
  );
}
