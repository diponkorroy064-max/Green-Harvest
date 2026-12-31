import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Badge, Card, CardContent, CardHeader, CardTitle } from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import { fetchPublicCitiesServer } from '@/lib/catalog-server';

interface AboutPageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const resolvedLocale = hasLocale(routing.locales, locale) ? locale : routing.defaultLocale;
  const t = await getTranslations({ locale: resolvedLocale, namespace: 'About' });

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

export default async function AboutPage({ params }: AboutPageProps) {
  const { locale } = await params;
  setRequestLocale(locale);

  const isBn = locale === 'bn';
  const t = await getTranslations({ locale, namespace: 'About' });
  const { cities, error: citiesError } = await fetchPublicCitiesServer();

  const problems = [
    { title: t('problem1Title'), description: t('problem1Desc') },
    { title: t('problem2Title'), description: t('problem2Desc') },
    { title: t('problem3Title'), description: t('problem3Desc') },
  ];

  const steps = [
    { badge: t('step1Badge'), title: t('step1Title'), description: t('step1Desc') },
    { badge: t('step2Badge'), title: t('step2Title'), description: t('step2Desc') },
    { badge: t('step3Badge'), title: t('step3Title'), description: t('step3Desc') },
  ];

  const values = [
    { title: t('value1Title'), description: t('value1Desc') },
    { title: t('value2Title'), description: t('value2Desc') },
    { title: t('value3Title'), description: t('value3Desc') },
    { title: t('value4Title'), description: t('value4Desc') },
  ];

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Hero & Portfolio Demo Notice */}
      <section
        aria-labelledby="about-hero-heading"
        className="rounded-2xl border border-brand-200 bg-gradient-to-br from-brand-50 via-surface-card to-brand-100/60 p-5 sm:p-8"
      >
        <Badge variant="brand">{t('demoBadge')}</Badge>
        <h1
          id="about-hero-heading"
          className="mt-3 text-2xl font-bold tracking-tight text-ink sm:text-4xl"
        >
          {t('heroTitle')}
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-ink-muted sm:text-base">
          {t('heroSubtitle')}
        </p>
        <div
          role="note"
          className="mt-5 rounded-xl border border-brand-200 bg-surface-card/90 p-4 text-sm leading-relaxed text-ink"
        >
          {t('demoNotice')}
        </div>
      </section>

      {/* Our Story & Mission */}
      <section
        aria-labelledby="about-story-heading"
        className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12"
      >
        <div className="min-w-0 rounded-2xl border border-line bg-surface-card p-5 sm:p-6 lg:col-span-7">
          <h2
            id="about-story-heading"
            className="text-xl font-bold tracking-tight text-ink sm:text-2xl"
          >
            {t('storyTitle')}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-muted sm:text-base">
            {t('storyParagraph1')}
          </p>
          <p className="mt-3 text-sm leading-relaxed text-ink-muted sm:text-base">
            {t('storyParagraph2')}
          </p>
        </div>

        <div className="min-w-0 rounded-2xl border border-brand-200 bg-brand-900 p-5 text-white sm:p-6 lg:col-span-5">
          <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
            {t('missionTitle')}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-brand-100 sm:text-base">
            {t('missionText')}
          </p>
        </div>
      </section>

      {/* The Problem Farmers Face */}
      <section aria-labelledby="about-problem-heading" className="mt-12">
        <h2
          id="about-problem-heading"
          className="text-xl font-bold tracking-tight text-ink sm:text-2xl"
        >
          {t('problemTitle')}
        </h2>
        <p className="mt-1 text-sm text-ink-muted">{t('problemSubtitle')}</p>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {problems.map((item) => (
            <Card key={item.title} className="h-full">
              <CardHeader>
                <CardTitle>{item.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-ink-muted">{item.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* How Green Harvest Works */}
      <section aria-labelledby="about-how-heading" className="mt-12">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2
              id="about-how-heading"
              className="text-xl font-bold tracking-tight text-ink sm:text-2xl"
            >
              {t('howItWorksTitle')}
            </h2>
            <p className="mt-1 text-sm text-ink-muted">{t('howItWorksSubtitle')}</p>
          </div>
          <Badge variant="brand">{t('flowLabel')}</Badge>
        </div>

        <ol className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {steps.map((step) => (
            <li key={step.badge} className="min-w-0">
              <Card className="h-full">
                <CardHeader>
                  <div>
                    <Badge variant="brand">{step.badge}</Badge>
                  </div>
                  <CardTitle className="mt-2">{step.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-ink-muted">{step.description}</p>
                </CardContent>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      {/* Cities Served (from API) */}
      <section aria-labelledby="about-cities-heading" className="mt-12">
        <h2
          id="about-cities-heading"
          className="text-xl font-bold tracking-tight text-ink sm:text-2xl"
        >
          {t('citiesTitle')}
        </h2>
        <p className="mt-1 text-sm text-ink-muted">{t('citiesSubtitle')}</p>

        {citiesError ? (
          <div className="mt-5 rounded-xl border border-line bg-surface-card p-5 text-sm text-ink-muted">
            {t('citiesUnavailable')}
          </div>
        ) : cities.length === 0 ? (
          <div className="mt-5 rounded-xl border border-line bg-surface-card p-5 text-sm text-ink-muted">
            {t('citiesEmpty')}
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {cities.map((city) => (
              <Card key={city.id} className="flex flex-col justify-between">
                <CardHeader>
                  <CardTitle>{isBn ? city.nameBn : city.name}</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm text-ink-muted">
                    {t('cityDeliveryFee', { fee: city.deliveryFee })}
                  </span>
                  <Link
                    href={`/products?city=${encodeURIComponent(city.name)}`}
                    className="text-sm font-semibold text-brand-800 hover:text-brand-900 hover:underline"
                  >
                    {t('cityBrowseLink')} →
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Values */}
      <section aria-labelledby="about-values-heading" className="mt-12">
        <h2
          id="about-values-heading"
          className="text-xl font-bold tracking-tight text-ink sm:text-2xl"
        >
          {t('valuesTitle')}
        </h2>
        <p className="mt-1 text-sm text-ink-muted">{t('valuesSubtitle')}</p>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {values.map((val) => (
            <Card key={val.title} className="h-full">
              <CardHeader>
                <CardTitle>{val.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-ink-muted">{val.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Action Buttons */}
      <section
        aria-labelledby="about-cta-heading"
        className="mt-12 rounded-2xl border border-brand-200 bg-brand-900 p-6 text-white sm:p-8"
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 max-w-2xl">
            <h2 id="about-cta-heading" className="text-xl font-bold tracking-tight sm:text-2xl">
              {t('ctaTitle')}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-brand-100 sm:text-base">
              {t('ctaDescription')}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <Link
              href="/products"
              className="inline-flex h-11 items-center justify-center rounded-lg bg-white px-5 text-sm font-semibold text-brand-900 shadow-xs transition-colors hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {t('ctaBrowseProducts')}
            </Link>
            <Link
              href="/register?role=FARMER"
              className="inline-flex h-11 items-center justify-center rounded-lg border border-brand-300/70 bg-brand-800 px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {t('ctaJoinFarmer')}
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
