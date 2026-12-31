'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState, type FormEvent } from 'react';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
} from '@/components/ui';
import { Link, useRouter } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import { ApiClientError } from '@/lib/api-client';
import {
  getDashboardPathForRole,
  requestOtp,
  verifyOtp,
  type RegisterableRole,
} from '@/lib/auth-api';
import { useAuth } from './auth-provider';

export interface OtpAuthFormProps {
  mode: 'login' | 'register';
}

export function OtpAuthForm({ mode }: OtpAuthFormProps) {
  const t = useTranslations('Auth');
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const { user, status, setAuthenticatedUser } = useAuth();

  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<RegisterableRole>('CONSUMER');

  useEffect(() => {
    if (mode !== 'register' || typeof window === 'undefined') {
      return;
    }
    const roleParam = new URLSearchParams(window.location.search).get('role')?.toUpperCase();
    if (roleParam === 'FARMER' || roleParam === 'CONSUMER') {
      setRole(roleParam);
    }
  }, [mode]);
  const [needsRegistrationFields, setNeedsRegistrationFields] = useState(mode === 'register');
  const [cooldown, setCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'authenticated' && user) {
      router.replace(getDashboardPathForRole(user.role));
    }
  }, [status, user, router]);

  useEffect(() => {
    if (cooldown <= 0) {
      return;
    }
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleRequestOtp = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      const res = await requestOtp({ email: email.trim(), locale });
      setCooldown(res.cooldownSeconds);
      setStep('otp');
    } catch (err: unknown) {
      setErrorMessage(err instanceof ApiClientError ? err.message : t('genericError'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || submitting) {
      return;
    }
    setErrorMessage(null);
    setSubmitting(true);

    try {
      const res = await requestOtp({ email: email.trim(), locale });
      setCooldown(res.cooldownSeconds);
    } catch (err: unknown) {
      setErrorMessage(err instanceof ApiClientError ? err.message : t('genericError'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      const payload = needsRegistrationFields
        ? { email: email.trim(), code: code.trim(), name: name.trim(), role }
        : { email: email.trim(), code: code.trim() };

      const res = await verifyOtp(payload);
      setAuthenticatedUser(res.user);
      router.replace(getDashboardPathForRole(res.user.role));
    } catch (err: unknown) {
      if (
        err instanceof ApiClientError &&
        err.code === 'BAD_REQUEST' &&
        !needsRegistrationFields &&
        err.message.toLowerCase().includes('name and role')
      ) {
        setNeedsRegistrationFields(true);
        setErrorMessage(t('newAccountNotice'));
      } else {
        setErrorMessage(err instanceof ApiClientError ? err.message : t('genericError'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-md flex-col px-4 py-10 sm:px-6 sm:py-16">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">
            {mode === 'register' ? t('registerTitle') : t('loginTitle')}
          </CardTitle>
          <CardDescription>
            {mode === 'register' ? t('registerSubtitle') : t('loginSubtitle')}
          </CardDescription>
        </CardHeader>

        <CardContent>
          {errorMessage ? (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800"
            >
              {errorMessage}
            </div>
          ) : null}

          {step === 'email' ? (
            <form onSubmit={handleRequestOtp} className="flex flex-col gap-4">
              {mode === 'register' ? (
                <>
                  <Input
                    label={t('nameLabel')}
                    placeholder={t('namePlaceholder')}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    minLength={2}
                    maxLength={100}
                    autoComplete="name"
                  />

                  <fieldset className="flex flex-col gap-2">
                    <legend className="text-sm font-medium text-ink">{t('roleLabel')}</legend>
                    <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-ink has-checked:border-brand-700 has-checked:bg-brand-50">
                      <input
                        type="radio"
                        name="role"
                        value="CONSUMER"
                        checked={role === 'CONSUMER'}
                        onChange={() => setRole('CONSUMER')}
                        className="accent-brand-700"
                      />
                      <span>{t('roleConsumer')}</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-ink has-checked:border-brand-700 has-checked:bg-brand-50">
                      <input
                        type="radio"
                        name="role"
                        value="FARMER"
                        checked={role === 'FARMER'}
                        onChange={() => setRole('FARMER')}
                        className="accent-brand-700"
                      />
                      <span>{t('roleFarmer')}</span>
                    </label>
                  </fieldset>
                </>
              ) : null}

              <Input
                type="email"
                label={t('emailLabel')}
                placeholder={t('emailPlaceholder')}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />

              <Button type="submit" fullWidth loading={submitting}>
                {t('sendOtpButton')}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="flex flex-col gap-4">
              <div className="rounded-lg border border-brand-200 bg-brand-50 px-3 py-2.5 text-sm text-brand-900">
                <p>{t('otpSentNotice')}</p>
                <p className="mt-1 font-medium break-all">{email}</p>
              </div>

              <Input
                label={t('otpLabel')}
                placeholder={t('otpPlaceholder')}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                required
                autoComplete="one-time-code"
              />

              {needsRegistrationFields ? (
                <>
                  <Input
                    label={t('nameLabel')}
                    placeholder={t('namePlaceholder')}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    minLength={2}
                    maxLength={100}
                    autoComplete="name"
                  />

                  <fieldset className="flex flex-col gap-2">
                    <legend className="text-sm font-medium text-ink">{t('roleLabel')}</legend>
                    <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-ink has-checked:border-brand-700 has-checked:bg-brand-50">
                      <input
                        type="radio"
                        name="verify-role"
                        value="CONSUMER"
                        checked={role === 'CONSUMER'}
                        onChange={() => setRole('CONSUMER')}
                        className="accent-brand-700"
                      />
                      <span>{t('roleConsumer')}</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-ink has-checked:border-brand-700 has-checked:bg-brand-50">
                      <input
                        type="radio"
                        name="verify-role"
                        value="FARMER"
                        checked={role === 'FARMER'}
                        onChange={() => setRole('FARMER')}
                        className="accent-brand-700"
                      />
                      <span>{t('roleFarmer')}</span>
                    </label>
                  </fieldset>
                </>
              ) : null}

              <Button type="submit" fullWidth loading={submitting}>
                {t('verifyButton')}
              </Button>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={cooldown > 0 || submitting}
                  onClick={handleResend}
                >
                  {cooldown > 0 ? t('resendWait', { seconds: cooldown }) : t('resendButton')}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setStep('email');
                    setCode('');
                    setErrorMessage(null);
                  }}
                >
                  {t('changeEmailButton')}
                </Button>
              </div>
            </form>
          )}

          <p className="mt-5 border-t border-line pt-4 text-center text-sm text-ink-muted">
            {mode === 'register' ? t('switchToLoginPrompt') : t('switchToRegisterPrompt')}{' '}
            <Link
              href={mode === 'register' ? '/login' : '/register'}
              className="font-semibold text-brand-800 hover:underline"
            >
              {mode === 'register' ? t('switchToLoginLink') : t('switchToRegisterLink')}
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
