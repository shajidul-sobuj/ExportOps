'use client';

import React from 'react';
import Link from 'next/link';
import { CookieSettingsButton } from '@/components/public/CookieConsentBar';
import FooterNewsletter from '@/components/public/FooterNewsletter';
import { SITE_CONFIG, siteValue } from '@/lib/site-config';
import { useLanguage } from '@/components/domain/LanguageContext';

const SOCIAL_ICONS = [
  { key: 'linkedin', label: 'ExportOps on LinkedIn', size: 18, path: 'M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9h4v12H3zM9 9h3.8v1.7h.05c.53-1 1.83-2.05 3.77-2.05 4.03 0 4.78 2.65 4.78 6.1V21h-4v-5.5c0-1.3-.02-3-1.83-3-1.83 0-2.1 1.43-2.1 2.9V21H9z' },
  { key: 'facebook', label: 'ExportOps on Facebook', size: 18, path: 'M14 8h3V4h-3c-2.76 0-5 2.24-5 5v2H6v4h3v7h4v-7h3l1-4h-4V9c0-.55.45-1 1-1z' },
  { key: 'youtube', label: 'ExportOps on YouTube', size: 20, path: 'M21.6 7.2a2.5 2.5 0 0 0-1.76-1.77C18.25 5 12 5 12 5s-6.25 0-7.84.43A2.5 2.5 0 0 0 2.4 7.2 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.8 2.5 2.5 0 0 0 1.76 1.77C5.75 19 12 19 12 19s6.25 0 7.84-.43a2.5 2.5 0 0 0 1.76-1.77A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.8zM10 15V9l5.2 3z' },
  { key: 'x', label: 'ExportOps on X', size: 16, path: 'M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.78zm-1.08 16.2h1.7L7.4 4.73H5.58z' },
] as const;

export interface LandingFooterProps {
  isAuthenticated?: boolean;
  dashboardHref?: string;
}

export default function LandingFooter({
  isAuthenticated = false,
  dashboardHref = '/dashboard',
}: LandingFooterProps) {
  const { t, locale } = useLanguage();
  const bn = locale === 'bn' ? 'font-bengali leading-relaxed' : '';
  const senderInfo = `${SITE_CONFIG.legalName ?? 'ExportOps'}, ${SITE_CONFIG.registeredAddress ?? 'Dhaka, Bangladesh'}`;
  const supportEmail = siteValue('supportEmail');

  return (
    <footer className="border-t border-[#1A2A24] bg-app">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-10 pt-16 pb-10 grid grid-cols-1 md:grid-cols-4 gap-10">
        {/* Brand column + compact newsletter signup */}
        <div className="md:col-span-2 min-w-0 flex flex-col gap-[18px] max-w-[440px]">
          <a
            href="/#top"
            className="inline-flex items-center gap-2.5 text-ink-1 font-grotesk font-bold text-[22px] tracking-[-0.5px]"
          >
            <span className="w-8 h-8 rounded-[8px] bg-brand inline-flex items-center justify-center shrink-0">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#0A1411"
                strokeWidth="2.4"
                aria-hidden="true"
              >
                <path d="M5 12l4 4 10-10" />
              </svg>
            </span>
            <span>ExportOps</span>
          </a>

          <div
            className={`font-grotesk font-bold text-[30px] leading-[1.1] tracking-[-1px] text-ink-1 ${bn}`}
          >
            {t('landing.hero_h1_line1')}
            <br />
            <span className="font-serif-accent italic font-normal text-[1.12em] tracking-[-0.5px] text-brand">
              {t('landing.hero_h1_line2')}
            </span>
          </div>

          <p className={`text-sm leading-[1.7] text-ink-2 ${bn}`}>
            {t('landing.footer_desc_before_bn')}{' '}
            <span lang="bn" className="font-bengali leading-relaxed text-sage">
              বাংলা
            </span>{' '}
            {t('landing.footer_desc_after_bn')}
          </p>

          {SOCIAL_ICONS.some((s) => SITE_CONFIG.social[s.key]) && (
            <div className="flex flex-wrap gap-2.5">
              {SOCIAL_ICONS.filter((s) => SITE_CONFIG.social[s.key]).map((s) => (
                <a
                  key={s.key}
                  href={SITE_CONFIG.social[s.key] as string}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.label}
                  className="w-11 h-11 rounded-xl border border-[#2C5A45] bg-brand-soft text-sage inline-flex items-center justify-center transition-colors hover:border-brand hover:text-ink-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                >
                  <svg width={s.size} height={s.size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path fillRule="evenodd" d={s.path} />
                  </svg>
                </a>
              ))}
            </div>
          )}

          <div className="border-t border-[#1A2A24] pt-5 mt-1">
            <FooterNewsletter senderInfo={senderInfo} />
          </div>
        </div>

        {/* Product nav */}
        <nav aria-label="Product" className={`flex flex-col gap-3.5 text-sm ${bn}`}>
          <div className="font-mono text-xs tracking-[2px] text-sage uppercase">
            {t('landing.footer_col_product')}
          </div>
          <a href="/#how" className="text-ink-2 hover:text-ink-1 transition-colors">
            {t('landing.nav_how')}
          </a>
          <a href="/#demo" className="text-ink-2 hover:text-ink-1 transition-colors">
            {t('landing.footer_link_sample')}
          </a>
          <a href="/#bangla" className="text-ink-2 hover:text-ink-1 transition-colors">
            <span lang="bn" className="font-bengali">
              বাংলা
            </span>{' '}
            {t('landing.nav_bangla_suffix')}
          </a>
          <a href="/#pricing" className="text-ink-2 hover:text-ink-1 transition-colors">
            {t('landing.nav_pricing')}
          </a>
          <Link href="/help" className="text-ink-2 hover:text-ink-1 transition-colors">
            {t('landing.footer_link_help')}
          </Link>
          <Link href="/site-map" className="text-ink-2 hover:text-ink-1 transition-colors">
            {t('landing.footer_link_sitemap')}
          </Link>
        </nav>

        {/* Get started nav */}
        <nav aria-label="Get started" className={`flex flex-col gap-3.5 text-sm ${bn}`}>
          <div className="font-mono text-xs tracking-[2px] text-sage uppercase">
            {t('landing.footer_col_start')}
          </div>
          <Link
            href={isAuthenticated ? dashboardHref : '/signup'}
            className="text-ink-2 hover:text-ink-1 transition-colors"
          >
            {isAuthenticated ? t('landing.nav_dashboard') : t('landing.nav_start_pilot')}
          </Link>
          <Link href="/login" className="text-ink-2 hover:text-ink-1 transition-colors">
            {t('landing.nav_sign_in')}
          </Link>
          <a
            href={`mailto:${supportEmail}`}
            className="text-ink-2 hover:text-ink-1 transition-colors"
          >
            {t('landing.footer_link_talk')}
          </a>
        </nav>
      </div>

      {/* Legal row */}
      <div
        className={`max-w-[1200px] mx-auto px-5 sm:px-10 pt-6 pb-8 border-t border-[#1A2A24] flex flex-wrap gap-4 items-center justify-between text-[13px] text-ink-3 ${bn}`}
      >
        <span>{t('landing.footer_rights')}</span>
        <span className="flex flex-wrap items-center gap-5">
          <Link href="/privacy" className="text-ink-3 hover:text-ink-1 transition-colors">
            {t('landing.footer_privacy')}
          </Link>
          <Link href="/terms" className="text-ink-3 hover:text-ink-1 transition-colors">
            {t('landing.footer_terms')}
          </Link>
          <Link href="/privacy#cookies" className="text-ink-3 hover:text-ink-1 transition-colors">
            {t('landing.footer_cookies')}
          </Link>
          <CookieSettingsButton className="text-left text-[13px] text-ink-3 hover:text-ink-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus rounded-sm" />
          <Link
            href="/newsletter/unsubscribe"
            className="text-ink-3 hover:text-ink-1 transition-colors"
          >
            {t('landing.footer_unsubscribe')}
          </Link>
        </span>
      </div>

      {/* Oversized EXPORTOPS wordmark */}
      <div
        aria-hidden="true"
        className="max-w-[1200px] mx-auto px-5 sm:px-10 pt-4 pb-7 overflow-hidden"
      >
        <svg viewBox="0 0 1000 150" className="w-full h-auto select-none" focusable="false">
          <text
            x="500"
            y="128"
            textAnchor="middle"
            textLength="1000"
            lengthAdjust="spacingAndGlyphs"
            className="font-grotesk font-bold"
            fontSize="168"
            letterSpacing="-6"
            fill="#21453A"
          >
            EXPORTOPS
          </text>
        </svg>
      </div>
    </footer>
  );
}
