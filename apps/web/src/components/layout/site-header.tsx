'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useSelector } from 'react-redux';
import { useAuth } from '@/components/auth/auth-provider';
import { LanguageSwitcher } from '@/components/language-switcher';
import { Badge, Button } from '@/components/ui';
import { Link, useRouter } from '@/i18n/navigation';
import { getDashboardPathForRole } from '@/lib/auth-api';
import { selectCartItemCount } from '@/store/cart-slice';

export function SiteHeader() {
  const tCommon = useTranslations('Common');
  const tNav = useTranslations('Nav');
  const { user, status, signOut } = useAuth();
  const cartCount = useSelector(selectCartItemCount);
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  const dashboardHref = user ? getDashboardPathForRole(user.role) : '/login';

  const handleSignOut = async () => {
    await signOut();
    setMenuOpen(false);
    router.replace('/login');
  };

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface-card/95 backdrop-blur-xs">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2 text-lg font-bold tracking-tight text-brand-800 sm:text-xl"
        >
          <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-700 text-white"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-4 w-4"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M11 20A7 7 0 0 1 4 13C4 7 11 4 20 4c0 9-3 16-9 16Zm0 0V11"
              />
            </svg>
          </span>
          <span className="truncate">{tCommon('brandName')}</span>
        </Link>

        <nav aria-label={tNav('ariaLabel')} className="hidden items-center gap-5 md:flex">
          <Link
            href="/products"
            className="text-sm font-medium text-ink-muted transition-colors hover:text-brand-800"
          >
            {tNav('catalog')}
          </Link>

          <Link
            href="/about"
            className="text-sm font-medium text-ink-muted transition-colors hover:text-brand-800"
          >
            {tNav('about')}
          </Link>

          <Link
            href="/contact"
            className="text-sm font-medium text-ink-muted transition-colors hover:text-brand-800"
          >
            {tNav('contact')}
          </Link>

          <Link
            href="/cart"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted transition-colors hover:text-brand-800"
          >
            <span>{tNav('cart')}</span>
            {cartCount > 0 ? <Badge variant="brand">{cartCount}</Badge> : null}
          </Link>

          {status === 'authenticated' && user ? (
            <>
              <Link
                href={dashboardHref}
                className="text-sm font-medium text-ink-muted transition-colors hover:text-brand-800"
              >
                {tNav('dashboard')}
              </Link>
              <Badge variant="brand">{tCommon(`roles.${user.role}`)}</Badge>
              <Button variant="outline" size="sm" onClick={handleSignOut}>
                {tNav('signOut')}
              </Button>
            </>
          ) : (
            <>
              <Link
                href="/register"
                className="text-sm font-medium text-ink-muted transition-colors hover:text-brand-800"
              >
                {tNav('register')}
              </Link>
              <Link
                href="/login"
                className="rounded-lg bg-brand-700 px-3.5 py-1.5 text-sm font-medium text-white transition-colors hover:bg-brand-800"
              >
                {tNav('signIn')}
              </Link>
            </>
          )}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <LanguageSwitcher />
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-label={tNav('menuToggle')}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface-card text-ink hover:bg-brand-50 md:hidden"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-5 w-5"
            >
              {menuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {menuOpen ? (
        <nav
          aria-label={tNav('ariaLabel')}
          className="border-t border-line bg-surface-card px-4 py-3 md:hidden"
        >
          <div className="flex flex-col gap-2">
            <Link
              href="/products"
              onClick={() => setMenuOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-ink hover:bg-brand-50"
            >
              {tNav('catalog')}
            </Link>

            <Link
              href="/about"
              onClick={() => setMenuOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-ink hover:bg-brand-50"
            >
              {tNav('about')}
            </Link>

            <Link
              href="/contact"
              onClick={() => setMenuOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-ink hover:bg-brand-50"
            >
              {tNav('contact')}
            </Link>

            <Link
              href="/cart"
              onClick={() => setMenuOpen(false)}
              className="flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-ink hover:bg-brand-50"
            >
              <span>{tNav('cart')}</span>
              {cartCount > 0 ? <Badge variant="brand">{cartCount}</Badge> : null}
            </Link>

            {status === 'authenticated' && user ? (
              <>
                <Link
                  href={dashboardHref}
                  onClick={() => setMenuOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-ink hover:bg-brand-50"
                >
                  {tNav('dashboard')}
                </Link>
                <div className="px-3 py-1">
                  <Badge variant="brand">{tCommon(`roles.${user.role}`)}</Badge>
                </div>
                <Button variant="outline" size="sm" fullWidth onClick={handleSignOut}>
                  {tNav('signOut')}
                </Button>
              </>
            ) : (
              <>
                <Link
                  href="/register"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-ink hover:bg-brand-50"
                >
                  {tNav('register')}
                </Link>
                <Link
                  href="/login"
                  onClick={() => setMenuOpen(false)}
                  className="mt-1 rounded-lg bg-brand-700 px-3 py-2 text-center text-sm font-medium text-white hover:bg-brand-800"
                >
                  {tNav('signIn')}
                </Link>
              </>
            )}
          </div>
        </nav>
      ) : null}
    </header>
  );
}
