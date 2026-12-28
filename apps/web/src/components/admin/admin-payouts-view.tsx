'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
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
  Input,
  LoadingState,
} from '@/components/ui';
import { adminCreatePayout, adminMarkPayoutPaid, fetchAdminPayouts } from '@/lib/admin-api';
import { ApiClientError } from '@/lib/api-client';
import type { FarmerPayoutRecord } from '@/lib/farmer-api';
import { AdminNav } from './admin-nav';

function AdminPayoutsInner() {
  const t = useTranslations('Admin');
  const tFarmer = useTranslations('Farmer');
  const tCommon = useTranslations('Common');
  const tAuth = useTranslations('Auth');

  const [payouts, setPayouts] = useState<FarmerPayoutRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [farmerId, setFarmerId] = useState('');
  const [reference, setReference] = useState('');
  const [markAsPaid, setMarkAsPaid] = useState(false);
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadPayouts = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchAdminPayouts();
      setPayouts(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPayouts();
  }, [loadPayouts]);

  const handleCreatePayout = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setActionError(null);
    setCreating(true);
    try {
      await adminCreatePayout({
        farmerId: farmerId.trim(),
        ...(reference.trim() ? { reference: reference.trim() } : {}),
        markAsPaid,
      });
      setFarmerId('');
      setReference('');
      setMarkAsPaid(false);
      await loadPayouts();
    } catch (err: unknown) {
      setActionError(err instanceof ApiClientError ? err.message : tAuth('genericError'));
    } finally {
      setCreating(false);
    }
  };

  const handleMarkPaid = async (id: string) => {
    setActionError(null);
    setBusyId(id);
    try {
      await adminMarkPayoutPaid(id);
      await loadPayouts();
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
          {t('payoutsTitle')}
        </h1>
        <p className="mt-1 text-sm text-ink-muted">{t('payoutsSubtitle')}</p>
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

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>{t('createPayoutTitle')}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreatePayout} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label={t('farmerIdLabel')}
              value={farmerId}
              onChange={(e) => setFarmerId(e.target.value)}
              required
            />
            <Input
              label={t('referenceLabel')}
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-ink sm:col-span-2">
              <input
                type="checkbox"
                checked={markAsPaid}
                onChange={(e) => setMarkAsPaid(e.target.checked)}
                className="accent-brand-700"
              />
              <span>{t('markPaidNowLabel')}</span>
            </label>
            <div className="sm:col-span-2">
              <Button type="submit" size="sm" loading={creating}>
                {t('createPayoutButton')}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="mt-6">
        {loading ? (
          <LoadingState label={tCommon('loading')} />
        ) : payouts.length === 0 ? (
          <EmptyState
            title={tFarmer('payoutEmptyTitle')}
            description={tFarmer('payoutEmptyDesc')}
          />
        ) : (
          <div className="flex flex-col gap-3">
            {payouts.map((payout) => (
              <Card key={payout.id}>
                <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-base text-brand-800">৳{payout.netAmount}</CardTitle>
                    <CardDescription>
                      {payout.farmerId} · {tFarmer('payoutItemsCount', { count: payout.itemCount })}
                    </CardDescription>
                  </div>
                  <Badge variant={payout.status === 'PAID' ? 'success' : 'warning'}>
                    {tFarmer(`payoutStatuses.${payout.status}`)}
                  </Badge>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
                  <span>
                    {tFarmer('grossLabel')}: ৳{payout.grossAmount}
                  </span>
                  <span>
                    {tFarmer('commissionTotalLabel')}: -৳{payout.commissionTotal}
                  </span>
                  {payout.reference ? (
                    <span>
                      {tFarmer('payoutReferenceLabel')}: {payout.reference}
                    </span>
                  ) : null}
                </CardContent>
                {payout.status === 'PENDING' ? (
                  <CardFooter>
                    <Button
                      variant="primary"
                      size="sm"
                      loading={busyId === payout.id}
                      disabled={busyId !== null}
                      onClick={() => void handleMarkPaid(payout.id)}
                    >
                      {t('markAsPaidButton')}
                    </Button>
                  </CardFooter>
                ) : null}
              </Card>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

export function AdminPayoutsView() {
  return (
    <RoleGuard allowedRoles={['ADMIN']}>
      <AdminPayoutsInner />
    </RoleGuard>
  );
}
