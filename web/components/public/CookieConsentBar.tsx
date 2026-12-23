'use client';

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import {
  COOKIE_CONSENT_OPEN_EVENT,
  DEFAULT_OPTIONAL_PREFERENCES,
  buildCookieConsent,
  persistCookieConsent,
  readStoredCookieConsent,
  type CookieConsentPreferences,
} from '@/lib/cookies/consent';
import { useLanguage } from '@/components/domain/LanguageContext';

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/**
 * Footer button that lets visitors reopen the cookie bar and change their choice at any time.
 */
export function CookieSettingsButton({
  className,
  label,
}: {
  className?: string;
  label?: string;
}) {
  const { t, locale } = useLanguage();
  const bn = locale === 'bn' ? 'font-bengali leading-relaxed' : '';

  const handleOpen = () => {
    window.dispatchEvent(new CustomEvent(COOKIE_CONSENT_OPEN_EVENT));
  };

  return (
    <button
      type="button"
      onClick={handleOpen}
      className={`${
        className ??
        'text-left text-sm text-ink-2 hover:text-ink-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus rounded-sm'
      }${bn ? ` ${bn}` : ''}`}
    >
      {label ?? t('cookies.settings_button')}
    </button>
  );
}

/**
 * Full-width bottom cookie consent bar.
 * - `<section aria-labelledby="cookie-consent-heading">` with heading "About cookies"
 * - Left: heading, 1–2 lines explaining cookie usage, and "Learn more" link
 * - Right: equal-size, equal-style "Reject" and "Accept" buttons + "Customize" text button
 * - Non-necessary toggles always start OFF
 * - Reserves matching bottom padding on `document.body` while fixed bar is open so focused elements stay visible
 * - Removes bar on choice and announces the result via an `aria-live="polite"` region
 */
export default function CookieConsentBar() {
  const { t, locale } = useLanguage();
  const bn = locale === 'bn' ? 'font-bengali leading-relaxed' : '';
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [preferencesOn, setPreferencesOn] = useState<boolean>(DEFAULT_OPTIONAL_PREFERENCES.preferences);
  const [analyticsOn, setAnalyticsOn] = useState<boolean>(DEFAULT_OPTIONAL_PREFERENCES.analytics);
  const [announcement, setAnnouncement] = useState('');

  const barRef = useRef<HTMLElement | null>(null);
  const customizeBtnRef = useRef<HTMLButtonElement | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const customizeHeadingRef = useRef<HTMLHeadingElement | null>(null);

  useEffect(() => {
    setMounted(true);
    const stored = readStoredCookieConsent();
    if (stored) {
      setPreferencesOn(stored.preferences);
      setAnalyticsOn(stored.analytics);
      setVisible(false);
    } else {
      setPreferencesOn(DEFAULT_OPTIONAL_PREFERENCES.preferences);
      setAnalyticsOn(DEFAULT_OPTIONAL_PREFERENCES.analytics);
      setVisible(true);
    }
  }, []);

  // Reopen cleanly when triggered from footer "Cookie settings"
  useEffect(() => {
    const handleReopen = () => {
      openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const stored = readStoredCookieConsent();
      if (stored) {
        setPreferencesOn(stored.preferences);
        setAnalyticsOn(stored.analytics);
      } else {
        setPreferencesOn(DEFAULT_OPTIONAL_PREFERENCES.preferences);
        setAnalyticsOn(DEFAULT_OPTIONAL_PREFERENCES.analytics);
      }
      setCustomizing(true);
      setVisible(true);
    };

    window.addEventListener(COOKIE_CONSENT_OPEN_EVENT, handleReopen);
    return () => window.removeEventListener(COOKIE_CONSENT_OPEN_EVENT, handleReopen);
  }, []);

  // Keep body bottom padding & scroll-padding-bottom matched to the fixed bar's live height
  useIsomorphicLayoutEffect(() => {
    if (!visible || !barRef.current) {
      document.body.style.paddingBottom = '';
      document.documentElement.style.scrollPaddingBottom = '';
      return;
    }

    const el = barRef.current;
    const syncPadding = () => {
      const h = Math.ceil(el.getBoundingClientRect().height);
      if (h > 0) {
        document.body.style.paddingBottom = `${h}px`;
        document.documentElement.style.scrollPaddingBottom = `${h + 16}px`;
      }
    };

    syncPadding();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(syncPadding);
      ro.observe(el);
    }
    window.addEventListener('resize', syncPadding);

    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', syncPadding);
      document.body.style.paddingBottom = '';
      document.documentElement.style.scrollPaddingBottom = '';
    };
  }, [visible, customizing]);

  // Close customize view on Escape and return focus cleanly
  useEffect(() => {
    if (!visible || !customizing) return;
    customizeHeadingRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCustomizing(false);
        requestAnimationFrame(() => customizeBtnRef.current?.focus());
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, customizing]);

  const commitChoice = useCallback(
    (consent: CookieConsentPreferences) => {
      persistCookieConsent(consent);
      setPreferencesOn(consent.preferences);
      setAnalyticsOn(consent.analytics);
      setCustomizing(false);
      setVisible(false);

      if (consent.decision === 'accepted') {
        setAnnouncement(t('cookies.announce_accepted'));
      } else if (consent.decision === 'rejected') {
        setAnnouncement(t('cookies.announce_rejected'));
      } else if (consent.preferences && consent.analytics) {
        setAnnouncement(t('cookies.announce_custom_both'));
      } else if (consent.preferences) {
        setAnnouncement(t('cookies.announce_custom_preferences'));
      } else if (consent.analytics) {
        setAnnouncement(t('cookies.announce_custom_analytics'));
      } else {
        setAnnouncement(t('cookies.announce_custom_none'));
      }

      const opener = openerRef.current;
      if (opener && document.contains(opener)) {
        requestAnimationFrame(() => opener.focus());
        openerRef.current = null;
      }
    },
    [t],
  );

  const handleReject = () => {
    commitChoice(buildCookieConsent('rejected'));
  };

  const handleAccept = () => {
    commitChoice(buildCookieConsent('accepted'));
  };

  const handleSaveCustom = () => {
    commitChoice(
      buildCookieConsent('custom', {
        preferences: preferencesOn,
        analytics: analyticsOn,
      }),
    );
  };

  // Identical size and identical look for both "Reject" and "Accept" (no visual bias)
  const equalActionButtonClass =
    'inline-flex items-center justify-center flex-1 sm:flex-none h-9 sm:h-11 sm:min-w-[112px] px-3 sm:px-5 rounded-xl border border-line-strong bg-surface-2 hover:bg-canvas text-ink-1 text-xs sm:text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1';

  return (
    <>
      {/* Persistent polite live region so the choice announcement is reliably read after the bar unmounts */}
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </div>

      {mounted && visible && (
        <section
          ref={barRef}
          aria-labelledby="cookie-consent-heading"
          data-testid="cookie-consent-bar"
          className={`fixed inset-x-0 bottom-0 z-50 w-full border-t border-line bg-surface-1 text-ink-1 shadow-[0_-8px_24px_rgba(20,26,23,0.08)] dark:shadow-[0_-8px_28px_rgba(0,0,0,0.45)] ${bn}`}
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 sm:py-4">
            {!customizing ? (
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 lg:gap-8">
                {/* Left: heading, concise explanation, and Learn more link */}
                <div className="space-y-0.5 sm:space-y-1 max-w-2xl">
                  <h2
                    id="cookie-consent-heading"
                    className={`font-display text-xs sm:text-[15px]/[1.3] font-bold text-ink-1 ${bn}`}
                  >
                    {t('cookies.heading')}
                  </h2>
                  <p className="text-[11px]/[1.45] sm:text-[13px]/[1.55] text-ink-2">
                    {t('cookies.summary_body')}{' '}
                    <Link
                      href="/privacy#cookies"
                      className="font-semibold text-brand underline underline-offset-4 hover:opacity-90 whitespace-nowrap"
                    >
                      {t('cookies.learn_more')}
                    </Link>
                  </p>
                </div>

                {/* Right: equal-weight Reject and Accept buttons + Customize text button */}
                <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={handleReject}
                    className={equalActionButtonClass}
                  >
                    {t('cookies.reject')}
                  </button>
                  <button
                    type="button"
                    onClick={handleAccept}
                    className={equalActionButtonClass}
                  >
                    {t('cookies.accept')}
                  </button>
                  <button
                    ref={customizeBtnRef}
                    type="button"
                    onClick={() => setCustomizing(true)}
                    className="inline-flex items-center justify-center h-9 sm:h-11 px-2 sm:px-3 text-xs sm:text-sm font-medium text-ink-2 hover:text-ink-1 underline underline-offset-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus rounded-lg shrink-0"
                  >
                    {t('cookies.customize')}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <h2
                      id="cookie-consent-heading"
                      ref={customizeHeadingRef}
                      tabIndex={-1}
                      className={`font-display text-base font-bold text-ink-1 focus:outline-none ${bn}`}
                    >
                      {t('cookies.customize_heading')}
                    </h2>
                    <p className="text-xs sm:text-[13px] text-ink-2 leading-relaxed">
                      {t('cookies.customize_body')}{' '}
                      <Link
                        href="/privacy#cookies"
                        className="font-semibold text-brand underline underline-offset-4"
                      >
                        {t('cookies.learn_more')}
                      </Link>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCustomizing(false)}
                    aria-label={t('cookies.back_aria')}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-canvas text-ink-2 hover:text-ink-1 hover:bg-surface-2 transition-colors"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {/* Necessary (always active) */}
                  <div className="rounded-xl border border-line bg-canvas p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-ink-1">
                        {t('cookies.cat_necessary_title')}
                      </span>
                      <span
                        className={`rounded-md border border-line bg-surface-2 px-2 py-0.5 font-mono text-[11px] font-medium text-ink-2 ${bn}`}
                      >
                        {t('cookies.always_on')}
                      </span>
                    </div>
                    <p className="text-xs text-ink-2 leading-relaxed">
                      {t('cookies.cat_necessary_body')}
                    </p>
                  </div>

                  {/* Preferences (starts OFF) */}
                  <div className="rounded-xl border border-line bg-canvas p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="cookie-toggle-preferences"
                        className="text-xs font-semibold text-ink-1 cursor-pointer"
                      >
                        {t('cookies.cat_preferences_title')}
                      </label>
                      <input
                        id="cookie-toggle-preferences"
                        type="checkbox"
                        checked={preferencesOn}
                        onChange={(e) => setPreferencesOn(e.target.checked)}
                        className="h-4 w-4 rounded border-line-strong accent-[#165144] dark:accent-[#41B784] cursor-pointer"
                      />
                    </div>
                    <p className="text-xs text-ink-2 leading-relaxed">
                      {t('cookies.cat_preferences_body_before_bn')}{' '}
                      <span lang="bn" className="font-bengali leading-relaxed">
                        বাংলা
                      </span>
                      {t('cookies.cat_preferences_body_after_bn')}
                    </p>
                  </div>

                  {/* Analytics & diagnostics (starts OFF) */}
                  <div className="rounded-xl border border-line bg-canvas p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="cookie-toggle-analytics"
                        className="text-xs font-semibold text-ink-1 cursor-pointer"
                      >
                        {t('cookies.cat_analytics_title')}
                      </label>
                      <input
                        id="cookie-toggle-analytics"
                        type="checkbox"
                        checked={analyticsOn}
                        onChange={(e) => setAnalyticsOn(e.target.checked)}
                        className="h-4 w-4 rounded border-line-strong accent-[#165144] dark:accent-[#41B784] cursor-pointer"
                      />
                    </div>
                    <p className="text-xs text-ink-2 leading-relaxed">
                      {t('cookies.cat_analytics_body')}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2.5 sm:gap-3 pt-1">
                  <button
                    type="button"
                    onClick={handleReject}
                    className={equalActionButtonClass}
                  >
                    {t('cookies.reject')}
                  </button>
                  <button
                    type="button"
                    onClick={handleAccept}
                    className={equalActionButtonClass}
                  >
                    {t('cookies.accept')}
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveCustom}
                    className="inline-flex items-center justify-center h-11 px-5 rounded-xl bg-brand hover:bg-brand-hover text-brand-fg text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1"
                  >
                    {t('cookies.save_preferences')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      )}
    </>
  );
}
