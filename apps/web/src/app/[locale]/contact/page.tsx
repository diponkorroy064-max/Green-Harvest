import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ContactForm } from '@/components/contact/contact-form';
import { Badge } from '@/components/ui';
import { CONTACT_INFO } from '@/config/contact-info';
import { routing } from '@/i18n/routing';

interface ContactPageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const resolvedLocale = hasLocale(routing.locales, locale) ? locale : routing.defaultLocale;
  const t = await getTranslations({ locale: resolvedLocale, namespace: 'Contact' });

  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    openGraph: {
      title: t('metaTitle'),
      description: t('metaDescription'),
      type: 'website',
    },
  };
}

export default async function ContactPage({ params }: ContactPageProps) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: 'Contact' });

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="max-w-3xl">
        <Badge variant="brand">{t('demoBadge')}</Badge>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-ink sm:text-4xl">
          {t('pageTitle')}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted sm:text-base">
          {t('pageSubtitle')}
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <section aria-label={t('formTitle')} className="min-w-0 lg:col-span-7">
          <ContactForm />
        </section>

        <aside
          aria-labelledby="contact-info-heading"
          className="min-w-0 rounded-2xl border border-line bg-surface-card p-5 shadow-xs sm:p-6 lg:col-span-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="contact-info-heading" className="text-xl font-bold tracking-tight text-ink">
              {t('info.title')}
            </h2>
            {CONTACT_INFO.isDemoPlaceholder ? (
              <Badge variant="neutral">{t('info.placeholderBadge')}</Badge>
            ) : null}
          </div>

          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            {t('info.placeholderNotice')}
          </p>

          <dl className="mt-5 flex flex-col gap-4 border-t border-line pt-4 text-sm">
            <div className="min-w-0">
              <dt className="font-semibold text-ink">{t('info.emailLabel')}</dt>
              <dd className="mt-1 break-all text-ink-muted">
                <a href={`mailto:${CONTACT_INFO.email}`} className="text-brand-800 hover:underline">
                  {CONTACT_INFO.email}
                </a>
              </dd>
            </div>

            <div className="min-w-0">
              <dt className="font-semibold text-ink">{t('info.phoneLabel')}</dt>
              <dd className="mt-1 text-ink-muted">
                {t(`info.${CONTACT_INFO.phonePlaceholderKey}`)}
              </dd>
            </div>

            <div className="min-w-0">
              <dt className="font-semibold text-ink">{t('info.addressLabel')}</dt>
              <dd className="mt-1 text-ink-muted">
                {t(`info.${CONTACT_INFO.addressPlaceholderKey}`)}
              </dd>
            </div>

            <div className="min-w-0">
              <dt className="font-semibold text-ink">{t('info.hoursLabel')}</dt>
              <dd className="mt-1 text-ink-muted">
                {t(`info.${CONTACT_INFO.hoursPlaceholderKey}`)}
              </dd>
            </div>
          </dl>

          <div className="mt-5 border-t border-line pt-4">
            <h3 className="text-sm font-semibold text-ink">{t('info.socialTitle')}</h3>
            <ul className="mt-2.5 flex flex-wrap gap-2">
              {CONTACT_INFO.socialLinks.map((item) => (
                <li key={item.id}>
                  {item.href ? (
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-brand-50"
                    >
                      {t(`info.${item.labelKey}`)}
                    </a>
                  ) : (
                    <span className="inline-flex items-center rounded-full border border-dashed border-line bg-surface px-3 py-1.5 text-xs text-ink-muted">
                      {t(`info.${item.labelKey}`)} — {t('info.socialPlaceholderSuffix')}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </main>
  );
}
