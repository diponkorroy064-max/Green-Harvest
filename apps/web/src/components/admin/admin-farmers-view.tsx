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
  Input,
  LoadingState,
} from '@/components/ui';
import {
  approveFarmerProfile,
  fetchAdminStats,
  fetchPendingFarmers,
  rejectFarmerProfile,
  type AdminStatsSummary,
  type PendingFarmerProfile,
} from '@/lib/admin-api';
import { ApiClientError } from '@/lib/api-client';
import { AdminNav } from './admin-nav';

function AdminFarmersInner() {
  const t = useTranslations('Admin');
  const tDash = useTranslations('Dashboard');
  const tCommon = useTranslations('Common');
  const tOrders = useTranslations('Orders');
  const tFarmer = useTranslations('Farmer');
  const tAuth = useTranslations('Auth');
  const { user } = useAuth();

  const [stats, setStats] = useState<AdminStatsSummary | null>(null);
  const [profiles, setProfiles] = useState<PendingFarmerProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reasonById, setReasonById] = useState<Record<string, string>>({});

  const loadPending = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const [summary, list] = await Promise.all([fetchAdminStats(), fetchPendingFarmers()]);
      setStats(summary);
      setProfiles(list);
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
      await approveFarmerProfile(id);
      setProfiles((prev) => prev.filter((p) => p.id !== id));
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
      await rejectFarmerProfile(id, reason);
      setProfiles((prev) => prev.filter((p) => p.id !== id));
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
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="brand">{tCommon('roles.ADMIN')}</Badge>
          </div>
          <CardTitle className="mt-1 text-2xl">{tDash('adminTitle')}</CardTitle>
          {user ? (
            <p className="text-sm font-medium text-brand-800">
              {tDash('welcome', { name: user.name })}
            </p>
          ) : null}
          <CardDescription>{tDash('adminSubtitle')}</CardDescription>
        </CardHeader>
      </Card>

      <AdminNav />

      {stats ? (
        <section aria-labelledby="admin-summary-heading" className="mt-6">
          <h2 id="admin-summary-heading" className="text-lg font-bold text-ink">
            {t('summaryTitle')}
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Card>
              <CardHeader>
                <CardDescription>{t('statTotalOrders')}</CardDescription>
                <CardTitle className="text-2xl">{stats.orders.total}</CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <CardDescription>{t('statDeliveredOrders')}</CardDescription>
                <CardTitle className="text-2xl text-emerald-800">
                  {stats.orders.delivered}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <CardDescription>{t('statPendingOrders')}</CardDescription>
                <CardTitle className="text-2xl text-amber-800">{stats.orders.pending}</CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <CardDescription>{t('statDeliveredSales')}</CardDescription>
                <CardTitle className="text-2xl text-brand-800">
                  ৳{stats.sales.deliveredTotal}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <CardDescription>{t('statTotalCommission')}</CardDescription>
                <CardTitle className="text-2xl text-brand-900">
                  ৳{stats.commission.totalCommission}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <CardDescription>{t('statFarmerNet')}</CardDescription>
                <CardTitle className="text-2xl text-emerald-900">
                  ৳{stats.commission.netFarmerEarnings}
                </CardTitle>
              </CardHeader>
            </Card>
          </div>
        </section>
      ) : null}

      <section aria-labelledby="admin-farmers-heading" className="mt-8">
        <h2 id="admin-farmers-heading" className="text-xl font-bold text-ink">
          {t('pendingFarmersTitle')}
        </h2>
        <p className="mt-1 text-sm text-ink-muted">{t('pendingFarmersSubtitle')}</p>

        {actionError ? (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {actionError}
          </div>
        ) : null}

        <div className="mt-5">
          {loading ? (
            <LoadingState label={tCommon('loading')} />
          ) : loadError ? (
            <ErrorState
              title={tOrders('errorTitle')}
              description={tOrders('errorDescription')}
              retryLabel={tCommon('retry')}
              onRetry={() => void loadPending()}
            />
          ) : profiles.length === 0 ? (
            <EmptyState
              title={t('pendingFarmersEmptyTitle')}
              description={t('pendingFarmersEmptyDesc')}
            />
          ) : (
            <div className="flex flex-col gap-4">
              {profiles.map((profile) => {
                const isBusy = busyId === profile.id;
                return (
                  <Card key={profile.id}>
                    <CardHeader className="flex-row flex-wrap items-start justify-between gap-2">
                      <div>
                        <CardTitle>{profile.farmName}</CardTitle>
                        <CardDescription>
                          {profile.district} · {profile.user.name} ({profile.user.email}) ·{' '}
                          {profile.user.phone}
                        </CardDescription>
                      </div>
                      <Badge variant="warning">{tFarmer('productStatuses.PENDING')}</Badge>
                    </CardHeader>

                    <CardContent className="flex flex-col gap-3 text-sm">
                      {profile.bio ? <p className="text-ink-muted">{profile.bio}</p> : null}
                      {profile.payoutAccountDetails ? (
                        <p className="text-xs text-ink-muted">
                          <strong>{t('payoutInfoLabel')}:</strong> {profile.payoutAccountDetails}
                        </p>
                      ) : null}

                      <Input
                        label={t('rejectReasonLabel')}
                        placeholder={t('rejectReasonPlaceholder')}
                        value={reasonById[profile.id] ?? ''}
                        onChange={(e) =>
                          setReasonById((prev) => ({ ...prev, [profile.id]: e.target.value }))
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
                        onClick={() => void handleApprove(profile.id)}
                      >
                        {t('approveButton')}
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        loading={isBusy}
                        disabled={busyId !== null}
                        onClick={() => void handleReject(profile.id)}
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
      </section>
    </main>
  );
}

export function AdminFarmersView() {
  return (
    <RoleGuard allowedRoles={['ADMIN']}>
      <AdminFarmersInner />
    </RoleGuard>
  );
}
