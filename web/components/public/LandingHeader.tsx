'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import BrandLogo from '@/components/domain/BrandLogo';
import { LayoutDashboard, LogIn, Menu, ShieldCheck, X } from 'lucide-react';
import { useLanguage } from '@/components/domain/LanguageContext';

export interface LandingHeaderProps {
  isAuthenticated?: boolean;
  dashboardHref?: string;
  isPlatformAdmin?: boolean;
  userEmail?: string;
}

export default function LandingHeader({
  isAuthenticated = false,
  dashboardHref = '/dashboard',
  isPlatformAdmin = false,
  userEmail,
}: LandingHeaderProps) {
  const { t, locale } = useLanguage();
  const bn = locale === 'bn' ? 'font-bengali leading-relaxed' : '';
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  const primaryLabel =
    dashboardHref === '/admin' ? t('landing.nav_admin') : t('landing.nav_dashboard');
  const PrimaryIcon = dashboardHref === '/admin' ? ShieldCheck : LayoutDashboard;

  return (
    <>
      <a
        href="#main"
        className={`sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-brand-fg focus:shadow-lg ${bn}`}
      >
        {t('landing.nav_skip')}
      </a>

      <div
        className="landing-nav sticky top-0 z-50 border-b border-transparent"
        data-scrolled={scrolled ? 'true' : undefined}
      >
        <header className="max-w-[1200px] mx-auto px-5 sm:px-10 py-5 sm:py-6 flex items-center justify-between gap-4">
          <a
            href="/#top"
            className="inline-flex items-center gap-2.5 text-ink-1 font-grotesk font-bold text-[18px] tracking-tight shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          >
            <BrandLogo size="sm" tone="dark" showWordmark={false} />
            <span>
              Export<span className="text-brand">Ops</span>
            </span>
          </a>

          <nav
            aria-label={t('landing.nav_aria')}
            className={`hidden md:flex items-baseline gap-5 lg:gap-7 text-sm ${bn}`}
          >
            <a
              href="/#how"
              className="landing-link whitespace-nowrap text-ink-2 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              {t('landing.nav_how')}
            </a>
            <a
              href="/#bangla"
              className="landing-link whitespace-nowrap text-ink-2 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <span lang="bn" className="font-bengali">
                বাংলা
              </span>{' '}
              {t('landing.nav_bangla_suffix')}
            </a>
            <a
              href="/#pricing"
              className="landing-link whitespace-nowrap text-ink-2 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              {t('landing.nav_pricing')}
            </a>
            <Link
              href="/faq"
              className="hidden lg:inline landing-link whitespace-nowrap text-ink-2 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              {t('landing.nav_faq')}
            </Link>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            {isAuthenticated ? (
              <>
                {isPlatformAdmin && dashboardHref !== '/admin' && (
                  <Link
                    href="/admin"
                    className={`landing-btn landing-btn-ghost hidden sm:inline-flex items-center gap-1.5 px-3 py-2.5 text-sm text-[#C9D6CF] rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${bn}`}
                  >
                    <ShieldCheck className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
                    <span>{t('landing.nav_admin')}</span>
                  </Link>
                )}
                <Link
                  href={dashboardHref}
                  title={userEmail ? `Signed in as ${userEmail}` : undefined}
                  className={`landing-btn landing-btn-primary inline-flex items-center gap-2 bg-brand text-brand-fg font-semibold text-sm px-[18px] py-2.5 sm:py-3 rounded-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-canvas whitespace-nowrap ${bn}`}
                >
                  <PrimaryIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{primaryLabel}</span>
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className={`landing-btn landing-btn-ghost hidden sm:inline-flex items-center text-[#C9D6CF] text-sm px-3.5 py-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus whitespace-nowrap ${bn}`}
                >
                  {t('landing.nav_sign_in')}
                </Link>
                <Link
                  href="/signup"
                  className={`landing-btn landing-btn-primary inline-flex items-center bg-brand text-brand-fg font-semibold text-sm px-4 sm:px-[18px] py-2.5 sm:py-3 rounded-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-canvas whitespace-nowrap ${bn}`}
                >
                  {t('landing.nav_start_pilot')}
                </Link>
              </>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label={mobileOpen ? t('landing.nav_close_menu') : t('landing.nav_open_menu')}
              aria-expanded={mobileOpen}
              aria-controls="public-mobile-menu"
              className="landing-btn landing-btn-subtle md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-ink-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              {mobileOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </header>

        {mobileOpen && (
          <>
            <div
              aria-hidden="true"
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 top-[76px] z-30 bg-black/60 md:hidden"
            />
            <div
              id="public-mobile-menu"
              className={`relative z-40 md:hidden border-t border-line bg-app px-5 py-4 space-y-1.5 shadow-xl max-h-[calc(100dvh-4.75rem)] overflow-y-auto overscroll-contain ${bn}`}
            >
              <a
                href="/#how"
                onClick={() => setMobileOpen(false)}
                className="landing-btn landing-btn-subtle block px-3 py-2.5 rounded-xl text-sm font-medium text-ink-2"
              >
                {t('landing.nav_how')}
              </a>
              <a
                href="/#bangla"
                onClick={() => setMobileOpen(false)}
                className="landing-btn landing-btn-subtle block px-3 py-2.5 rounded-xl text-sm font-medium text-ink-2"
              >
                <span lang="bn" className="font-bengali leading-relaxed">
                  বাংলা
                </span>{' '}
                {t('landing.nav_bangla_suffix')}
              </a>
              <a
                href="/#pricing"
                onClick={() => setMobileOpen(false)}
                className="landing-btn landing-btn-subtle block px-3 py-2.5 rounded-xl text-sm font-medium text-ink-2"
              >
                {t('landing.nav_pricing')}
              </a>
              <Link
                href="/faq"
                onClick={() => setMobileOpen(false)}
                className="landing-btn landing-btn-subtle block px-3 py-2.5 rounded-xl text-sm font-medium text-ink-2"
              >
                {t('landing.nav_faq')}
              </Link>
              <Link
                href="/help"
                onClick={() => setMobileOpen(false)}
                className="landing-btn landing-btn-subtle block px-3 py-2.5 rounded-xl text-sm font-medium text-ink-2"
              >
                {t('landing.footer_link_help')}
              </Link>
              <div className="pt-2 border-t border-line space-y-1">
                {isAuthenticated ? (
                  <Link
                    href={dashboardHref}
                    onClick={() => setMobileOpen(false)}
                    className="landing-btn flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-brand bg-brand-soft"
                  >
                    <PrimaryIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{primaryLabel}</span>
                  </Link>
                ) : (
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className="landing-btn landing-btn-subtle flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-ink-1"
                  >
                    <LogIn className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
                    <span>{t('landing.nav_sign_in_demo')}</span>
                  </Link>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
