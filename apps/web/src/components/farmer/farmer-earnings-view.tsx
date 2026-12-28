'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';
import { RoleGuard } from '@/components/auth/role-guard';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/ui';
import { fetchFarmerEarnings, type FarmerEarningsResponse } from '@/lib/farmer-api';
import { FarmerNav } from './farmer-nav';

function FarmerEarningsInner() {
  const t = useTranslations('Farmer');
  const tOrders = useTranslations('Orders');
  const tCommon = useTranslations('Common');

  const [data, setData] = useState<FarmerEarningsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadEarnings = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const summary = await fetchFarmerEarnings();
      setData(summary);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEarnings();
  }, [loadEarnings]);

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          {t('earningsTitle')}
        </h1>
        <p className="mt-1 text-sm text-ink-muted">{t('earningsSubtitle')}</p>
      </div>

      <FarmerNav />

      <div className="mt-6">
        {loading ? (
          <LoadingState label={tCommon('loading')} />
        ) : error || !data ? (
          <ErrorState
            title={tOrders('errorTitle')}
            description={tOrders('errorDescription')}
            retryLabel={tCommon('retry')}
            onRetry={() => void loadEarnings()}
          />
        ) : (
          <div className="flex flex-col gap-6">
            {/* Exact API totals */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Card className="border-amber-200 bg-amber-50/40">
                <CardHeader>
                  <CardDescription>{t('pendingEarningsCard')}</CardDescription>
                  <CardTitle className="text-2xl text-amber-900">৳{data.pendingTotal}</CardTitle>
                </CardHeader>
              </Card>

              <Card className="border-emerald-200 bg-emerald-50/40">
                <CardHeader>
                  <CardDescription>{t('paidEarningsCard')}</CardDescription>
                  <CardTitle className="text-2xl text-emerald-900">৳{data.paidTotal}</CardTitle>
                </CardHeader>
              </Card>

              <Card>
                <CardHeader>
                  <CardDescription>{t('totalDeliveredNetCard')}</CardDescription>
                  <CardTitle className="text-2xl text-brand-800">
                    ৳{data.breakdown.netDeliveredTotal}
                  </CardTitle>
                </CardHeader>
              </Card>
            </div>

            {/* Detailed API Breakdown */}
            <Card>
              <CardContent className="grid grid-cols-1 gap-3 pt-4 text-sm sm:grid-cols-2 sm:pt-5">
                <div className="flex justify-between gap-2">
                  <span className="text-ink-muted">{t('unpaidDeliveredLabel')}</span>
                  <span className="font-semibold text-ink">
                    ৳{data.breakdown.unpaidDeliveredNet}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-ink-muted">{t('pendingPayoutsLabel')}</span>
                  <span className="font-semibold text-ink">
                    ৳{data.breakdown.pendingPayoutsNet}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-ink-muted">{t('grossDeliveredLabel')}</span>
                  <span className="font-semibold text-ink">
                    ৳{data.breakdown.grossDeliveredTotal}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-ink-muted">{t('commissionTotalLabel')}</span>
                  <span className="font-semibold text-ink">
                    -৳{data.breakdown.commissionDeliveredTotal}
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Payout History */}
            <section aria-labelledby="payout-history-heading">
              <h2 id="payout-history-heading" className="text-xl font-bold text-ink">
                {t('payoutHistoryTitle')}
              </h2>

              <div className="mt-4">
                {data.payouts.length === 0 ? (
                  <EmptyState title={t('payoutEmptyTitle')} description={t('payoutEmptyDesc')} />
                ) : (
                  <div className="flex flex-col gap-3">
                    {data.payouts.map((payout) => (
                      <Card key={payout.id}>
                        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
                          <div>
                            <CardTitle className="text-base text-brand-800">
                              ৳{payout.netAmount}
                            </CardTitle>
                            <CardDescription>
                              {t('payoutItemsCount', { count: payout.itemCount })} ·{' '}
                              {new Date(payout.createdAt).toLocaleDateString()}
                            </CardDescription>
                          </div>
                          <Badge variant={payout.status === 'PAID' ? 'success' : 'warning'}>
                            {t(`payoutStatuses.${payout.status}`)}
                          </Badge>
                        </CardHeader>
                        <CardContent className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
                          <span>
                            {t('grossLabel')}: ৳{payout.grossAmount}
                          </span>
                          <span>
                            {t('commissionTotalLabel')}: -৳{payout.commissionTotal}
                          </span>
                          {payout.reference ? (
                            <span>
                              {t('payoutReferenceLabel')}: {payout.reference}
                            </span>
                          ) : null}
                          {payout.paidAt ? (
                            <span>
                              {t('paidAtLabel')}: {new Date(payout.paidAt).toLocaleDateString()}
                            </span>
                          ) : null}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}

export function FarmerEarningsView() {
  return (
    <RoleGuard allowedRoles={['FARMER']}>
      <FarmerEarningsInner />
    </RoleGuard>
  );
}
