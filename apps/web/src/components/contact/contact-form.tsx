'use client';

import { useTranslations } from 'next-intl';
import { useId, useRef, useState, type FormEvent } from 'react';
import { Button, Input } from '@/components/ui';
import { ApiClientError, apiFetch } from '@/lib/api-client';

interface ContactFormValues {
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  website: string;
}

type ContactFieldName = 'name' | 'email' | 'phone' | 'subject' | 'message';
type FieldErrors = Partial<Record<ContactFieldName, string>>;
type FormStatus = 'idle' | 'sending' | 'success' | 'error';

const INITIAL_VALUES: ContactFormValues = {
  name: '',
  email: '',
  phone: '',
  subject: '',
  message: '',
  website: '',
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MESSAGE_MAX_LENGTH = 2000;

export function ContactForm() {
  const t = useTranslations('Contact');
  const messageId = useId();
  const messageErrorId = `${messageId}-error`;
  const messageHintId = `${messageId}-hint`;

  const [values, setValues] = useState<ContactFormValues>(INITIAL_VALUES);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<FormStatus>('idle');
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Synchronous ref lock prevents double submit from rapid clicks or Enter presses.
  const submittingRef = useRef(false);
  const formRef = useRef<HTMLFormElement | null>(null);

  const validateValues = (current: ContactFormValues): FieldErrors => {
    const errors: FieldErrors = {};
    const name = current.name.trim();
    const email = current.email.trim();
    const phone = current.phone.trim();
    const subject = current.subject.trim();
    const message = current.message.trim();

    if (name.length < 2) {
      errors.name = t('errors.nameMin');
    } else if (name.length > 100) {
      errors.name = t('errors.nameMax');
    }

    if (!EMAIL_PATTERN.test(email) || email.length > 254) {
      errors.email = t('errors.emailInvalid');
    }

    if (phone.length > 0 && (phone.length < 6 || phone.length > 25)) {
      errors.phone = t('errors.phoneRange');
    }

    if (subject.length < 3) {
      errors.subject = t('errors.subjectMin');
    } else if (subject.length > 150) {
      errors.subject = t('errors.subjectMax');
    }

    if (message.length < 10) {
      errors.message = t('errors.messageMin');
    } else if (message.length > MESSAGE_MAX_LENGTH) {
      errors.message = t('errors.messageMax');
    }

    return errors;
  };

  const focusFirstInvalidField = (errors: FieldErrors) => {
    const order: ContactFieldName[] = ['name', 'email', 'phone', 'subject', 'message'];
    const firstKey = order.find((key) => Boolean(errors[key]));
    if (!firstKey || !formRef.current) return;

    const target = formRef.current.elements.namedItem(firstKey);
    if (target instanceof HTMLElement) {
      target.focus();
    }
  };

  const handleFieldChange = (field: keyof ContactFormValues, nextValue: string) => {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    if (field !== 'website' && fieldErrors[field]) {
      setFieldErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
    if (status === 'error') {
      setStatus('idle');
      setErrorBanner(null);
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submittingRef.current) {
      return;
    }

    const errors = validateValues(values);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setStatus('error');
      setErrorBanner(t('errors.fixFields'));
      focusFirstInvalidField(errors);
      return;
    }

    submittingRef.current = true;
    setFieldErrors({});
    setErrorBanner(null);
    setStatus('sending');

    try {
      await apiFetch<{ message: string; id?: string }>('/api/contact', {
        method: 'POST',
        skipAuthRefresh: true,
        body: {
          name: values.name.trim(),
          email: values.email.trim(),
          ...(values.phone.trim() ? { phone: values.phone.trim() } : {}),
          subject: values.subject.trim(),
          message: values.message.trim(),
          ...(values.website ? { website: values.website } : {}),
        },
      });

      setValues(INITIAL_VALUES);
      setFieldErrors({});
      setStatus('success');
    } catch (err: unknown) {
      // Keep all user input intact on failure so they can adjust or retry.
      setStatus('error');

      if (err instanceof ApiClientError) {
        if (err.status === 429) {
          setErrorBanner(t('errors.rateLimited'));
        } else if (err.status === 400 && Array.isArray(err.details)) {
          const serverFieldErrors: FieldErrors = {};
          for (const issue of err.details) {
            if (
              typeof issue === 'object' &&
              issue !== null &&
              'path' in issue &&
              'message' in issue &&
              typeof (issue as { path: unknown }).path === 'string' &&
              typeof (issue as { message: unknown }).message === 'string'
            ) {
              const path = (issue as { path: string }).path;
              const message = (issue as { message: string }).message;
              if (
                path === 'name' ||
                path === 'email' ||
                path === 'phone' ||
                path === 'subject' ||
                path === 'message'
              ) {
                serverFieldErrors[path] = message;
              }
            }
          }
          if (Object.keys(serverFieldErrors).length > 0) {
            setFieldErrors(serverFieldErrors);
            setErrorBanner(t('errors.fixFields'));
            focusFirstInvalidField(serverFieldErrors);
          } else {
            setErrorBanner(t('errors.submitFailed'));
          }
        } else {
          setErrorBanner(t('errors.submitFailed'));
        }
      } else {
        setErrorBanner(t('errors.submitFailed'));
      }
    } finally {
      submittingRef.current = false;
    }
  };

  const isSending = status === 'sending';

  return (
    <div className="min-w-0 rounded-2xl border border-line bg-surface-card p-5 shadow-xs sm:p-6">
      <h2 className="text-xl font-bold tracking-tight text-ink">{t('formTitle')}</h2>
      <p className="mt-1 text-sm text-ink-muted">{t('formSubtitle')}</p>

      {status === 'success' ? (
        <div
          role="status"
          aria-live="polite"
          className="mt-5 rounded-xl border border-brand-300 bg-brand-50 p-4"
        >
          <p className="text-sm font-semibold text-brand-900">{t('successTitle')}</p>
          <p className="mt-1 text-sm text-brand-800">{t('successDescription')}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => setStatus('idle')}
          >
            {t('sendAnotherButton')}
          </Button>
        </div>
      ) : null}

      {status === 'error' && errorBanner ? (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900"
        >
          {errorBanner}
        </div>
      ) : null}

      <form ref={formRef} onSubmit={handleSubmit} noValidate className="mt-5 flex flex-col gap-4">
        {/* Honeypot field: hidden from assistive tech & keyboard focus */}
        <div className="sr-only" aria-hidden="true">
          <label htmlFor="contact-website">{t('websiteLabel')}</label>
          <input
            id="contact-website"
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={values.website}
            onChange={(e) => handleFieldChange('website', e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            name="name"
            label={t('nameLabel')}
            placeholder={t('namePlaceholder')}
            required
            maxLength={100}
            autoComplete="name"
            disabled={isSending}
            value={values.name}
            error={fieldErrors.name}
            onChange={(e) => handleFieldChange('name', e.target.value)}
          />

          <Input
            name="email"
            type="email"
            label={t('emailLabel')}
            placeholder={t('emailPlaceholder')}
            required
            maxLength={254}
            autoComplete="email"
            disabled={isSending}
            value={values.email}
            error={fieldErrors.email}
            onChange={(e) => handleFieldChange('email', e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            name="phone"
            type="tel"
            label={t('phoneLabel')}
            placeholder={t('phoneInputPlaceholder')}
            maxLength={25}
            autoComplete="tel"
            disabled={isSending}
            value={values.phone}
            error={fieldErrors.phone}
            onChange={(e) => handleFieldChange('phone', e.target.value)}
          />

          <Input
            name="subject"
            label={t('subjectLabel')}
            placeholder={t('subjectPlaceholder')}
            required
            maxLength={150}
            disabled={isSending}
            value={values.subject}
            error={fieldErrors.subject}
            onChange={(e) => handleFieldChange('subject', e.target.value)}
          />
        </div>

        <div className="flex w-full min-w-0 flex-col gap-1.5">
          <label htmlFor={messageId} className="text-sm font-medium text-ink">
            {t('messageLabel')}
            <span aria-hidden="true" className="ml-0.5 text-red-600">
              *
            </span>
          </label>
          <textarea
            id={messageId}
            name="message"
            rows={5}
            required
            maxLength={MESSAGE_MAX_LENGTH}
            disabled={isSending}
            placeholder={t('messagePlaceholder')}
            aria-invalid={fieldErrors.message ? true : undefined}
            aria-describedby={fieldErrors.message ? messageErrorId : messageHintId}
            value={values.message}
            onChange={(e) => handleFieldChange('message', e.target.value)}
            className={`w-full min-w-0 resize-y rounded-lg border bg-surface-card p-3 text-sm text-ink placeholder:text-ink-muted/70 focus:outline-2 focus:outline-offset-0 disabled:cursor-not-allowed disabled:bg-stone-100 ${
              fieldErrors.message
                ? 'border-red-500 focus:outline-red-500'
                : 'border-line focus:border-brand-700 focus:outline-brand-600'
            }`}
          />
          {fieldErrors.message ? (
            <p id={messageErrorId} role="alert" className="text-xs text-red-600">
              {fieldErrors.message}
            </p>
          ) : (
            <p id={messageHintId} className="text-xs text-ink-muted">
              {t('messageCounter', {
                count: values.message.length,
                max: MESSAGE_MAX_LENGTH,
              })}
            </p>
          )}
        </div>

        <div className="pt-1">
          <Button
            type="submit"
            variant="primary"
            size="md"
            disabled={isSending}
            className="min-h-11 w-full sm:w-auto"
          >
            {isSending ? t('sendingButton') : t('submitButton')}
          </Button>
        </div>
      </form>
    </div>
  );
}
