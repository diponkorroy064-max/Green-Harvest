'use client';

import { useTranslations } from 'next-intl';
import {
  useCallback,
  useEffect,
  useState,
  type FocusEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { Badge, Button } from '@/components/ui';
import { Link, useRouter } from '@/i18n/navigation';

interface HeroSlide {
  id: string;
  imageSrc: string;
  badgeKey: 'slide1Badge' | 'slide2Badge' | 'slide3Badge';
  titleKey: 'slide1Title' | 'slide2Title' | 'slide3Title';
  descKey: 'slide1Desc' | 'slide2Desc' | 'slide3Desc';
  altKey: 'slide1Alt' | 'slide2Alt' | 'slide3Alt';
}

const HERO_SLIDES: readonly HeroSlide[] = [
  {
    id: 'orchard',
    imageSrc: '/images/products/seed-product-01.webp',
    badgeKey: 'slide1Badge',
    titleKey: 'slide1Title',
    descKey: 'slide1Desc',
    altKey: 'slide1Alt',
  },
  {
    id: 'vegetables',
    imageSrc: '/images/products/seed-product-03.webp',
    badgeKey: 'slide2Badge',
    titleKey: 'slide2Title',
    descKey: 'slide2Desc',
    altKey: 'slide2Alt',
  },
  {
    id: 'essentials',
    imageSrc: '/images/products/seed-product-11.webp',
    badgeKey: 'slide3Badge',
    titleKey: 'slide3Title',
    descKey: 'slide3Desc',
    altKey: 'slide3Alt',
  },
];

const CITY_OPTIONS = [
  { value: 'Dhaka', labelKey: 'cities.dhaka' as const },
  { value: 'Rajshahi', labelKey: 'cities.rajshahi' as const },
  { value: 'Chattogram', labelKey: 'cities.chattogram' as const },
] as const;

const AUTO_SLIDE_MS = 6000;

export function HomeHero() {
  const t = useTranslations('Home');
  const tHero = useTranslations('Home.hero');
  const tSlides = useTranslations('Home.hero.slides');
  const router = useRouter();

  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isManuallyPaused, setIsManuallyPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const [selectedCity, setSelectedCity] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mediaQuery.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => {
      mediaQuery.removeEventListener('change', handleChange);
    };
  }, []);

  const isAutoSlidePaused = prefersReducedMotion || isHovered || isFocused || isManuallyPaused;

  useEffect(() => {
    if (isAutoSlidePaused) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, AUTO_SLIDE_MS);
    return () => {
      window.clearInterval(timer);
    };
  }, [isAutoSlidePaused]);

  const goToPrev = useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  }, []);

  const goToNext = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
  }, []);

  const handleFocus = () => {
    setIsFocused(true);
  };

  const handleBlur = (e: FocusEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setIsFocused(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const targetTag = (e.target as HTMLElement | null)?.tagName;
    if (targetTag === 'INPUT' || targetTag === 'SELECT' || targetTag === 'TEXTAREA') {
      return;
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goToPrev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      goToNext();
    }
  };

  const handleSearchSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (selectedCity) {
      params.set('city', selectedCity);
    }
    const trimmed = searchQuery.trim();
    if (trimmed) {
      params.set('search', trimmed);
    }
    const qs = params.toString();
    router.push(qs ? `/products?${qs}` : '/products');
  };

  const activeSlide = HERO_SLIDES[activeIndex] ?? HERO_SLIDES[0]!;

  return (
    <section
      aria-roledescription="carousel"
      aria-label={tHero('carouselLabel')}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      className="overflow-hidden rounded-2xl border border-brand-200 bg-gradient-to-br from-brand-50 via-surface-card to-brand-50/70 p-4 shadow-xs sm:p-6 lg:p-8"
    >
      <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-8">
        {/* Left: Active Slide Headline, Search & City Form, Two CTA Buttons */}
        <div className="min-w-0 lg:col-span-7">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="brand">{tSlides(activeSlide.badgeKey)}</Badge>
            <Badge variant="warning">{t('paymentBadge')}</Badge>
          </div>

          <h1
            aria-live={isAutoSlidePaused ? 'polite' : 'off'}
            className="mt-3 text-2xl font-bold tracking-tight text-ink sm:text-4xl lg:text-5xl"
          >
            {tSlides(activeSlide.titleKey)}
          </h1>

          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-muted sm:text-base">
            {tSlides(activeSlide.descKey)}
          </p>

          {/* City Selector + Search Form -> /products?city=...&search=... */}
          <form
            onSubmit={handleSearchSubmit}
            className="mt-5 grid grid-cols-1 gap-2.5 rounded-xl border border-line bg-surface-card p-3 sm:grid-cols-12"
          >
            <div className="min-w-0 sm:col-span-4">
              <label htmlFor="hero-city" className="sr-only">
                {tHero('citySelectLabel')}
              </label>
              <select
                id="hero-city"
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                className="h-10 w-full min-w-0 rounded-lg border border-line bg-surface px-3 text-sm text-ink focus:border-brand-700 focus:outline-2 focus:outline-brand-600"
              >
                <option value="">{tHero('allCitiesOption')}</option>
                {CITY_OPTIONS.map((city) => (
                  <option key={city.value} value={city.value}>
                    {t(city.labelKey)}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0 sm:col-span-5">
              <label htmlFor="hero-search" className="sr-only">
                {tHero('searchLabel')}
              </label>
              <input
                id="hero-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={tHero('searchPlaceholder')}
                className="h-10 w-full min-w-0 rounded-lg border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-muted focus:border-brand-700 focus:outline-2 focus:outline-brand-600"
              />
            </div>

            <div className="min-w-0 sm:col-span-3">
              <Button type="submit" size="md" className="w-full">
                {tHero('searchSubmit')}
              </Button>
            </div>
          </form>

          {/* Two CTA Buttons */}
          <div className="mt-5 flex flex-col items-stretch gap-2.5 sm:flex-row sm:items-center">
            <Link
              href={
                selectedCity ? `/products?city=${encodeURIComponent(selectedCity)}` : '/products'
              }
              className="inline-flex h-11 items-center justify-center rounded-lg bg-brand-700 px-5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 sm:text-base"
            >
              {t('browseProductsCta')}
            </Link>
            <Link
              href="/register"
              className="inline-flex h-11 items-center justify-center rounded-lg border border-line bg-surface-card px-5 text-sm font-semibold text-ink transition-colors hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 sm:text-base"
            >
              {t('secondaryCta')}
            </Link>
          </div>
        </div>

        {/* Right: Active Slide Image + Manual Controls */}
        <div className="min-w-0 lg:col-span-5">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-brand-200 bg-brand-100">
            <img
              src={activeSlide.imageSrc}
              alt={tSlides(activeSlide.altKey)}
              width={800}
              height={600}
              fetchPriority="high"
              decoding="async"
              className="h-full w-full object-cover"
            />
            <span className="absolute right-2.5 bottom-2.5 rounded-full bg-black/65 px-2.5 py-0.5 text-xs font-medium text-white">
              {tHero('placeholderLabel')}
            </span>
          </div>

          {/* Manual Controls: Prev / Dots / Pause / Next */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={goToPrev}
                aria-label={tHero('previousSlide')}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface-card text-sm font-semibold text-ink transition-colors hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-brand-600"
              >
                <span aria-hidden="true">←</span>
              </button>
              <button
                type="button"
                onClick={goToNext}
                aria-label={tHero('nextSlide')}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface-card text-sm font-semibold text-ink transition-colors hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-brand-600"
              >
                <span aria-hidden="true">→</span>
              </button>
              <button
                type="button"
                onClick={() => setIsManuallyPaused((prev) => !prev)}
                aria-pressed={isManuallyPaused}
                aria-label={isManuallyPaused ? tHero('playAutoSlide') : tHero('pauseAutoSlide')}
                className="inline-flex h-9 items-center justify-center rounded-lg border border-line bg-surface-card px-2.5 text-xs font-medium text-ink transition-colors hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-brand-600"
              >
                {isManuallyPaused ? '▶' : '❚❚'}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="sr-only">
                {tHero('slideCounter', {
                  current: activeIndex + 1,
                  total: HERO_SLIDES.length,
                })}
              </span>
              {HERO_SLIDES.map((slide, idx) => {
                const isCurrent = idx === activeIndex;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-label={tHero('slideIndicator', { number: idx + 1 })}
                    aria-current={isCurrent ? 'true' : undefined}
                    className={`h-2.5 rounded-full transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${
                      isCurrent ? 'w-7 bg-brand-700' : 'w-2.5 bg-brand-300 hover:bg-brand-500'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
