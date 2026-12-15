'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Languages } from 'lucide-react';
import {
  createTranslator,
  LOCALE_COOKIE,
  type MessageKey,
  type MessageVars,
  type UiLocale,
} from '@/lib/i18n/translations';

interface LanguageContextValue {
  locale: UiLocale;
  setLocale: (next: UiLocale) => void;
  t: (key: MessageKey, vars?: MessageVars) => string;
  tn: (key: string, count: number, vars?: MessageVars) => string;
}

const englishTranslator = createTranslator('en');

const LanguageContext = createContext<LanguageContextValue>({
  locale: 'en',
  setLocale: () => {},
  t: englishTranslator.t,
  tn: englishTranslator.tn,
});

/**
 * Interface language for the workspace. The choice is stored in the `exportops-lang` cookie so server
 * components render in the same language; switching refreshes the route to re-render them.
 */
export function LanguageProvider({
  initialLocale = 'en',
  children,
}: {
  initialLocale?: UiLocale;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [locale, setLocaleState] = useState<UiLocale>(initialLocale);

  // Portalled content (dialogs, menus) sits outside the shell, so mirror the language on <html>.
  useEffect(() => {
    document.documentElement.lang = locale;
    return () => {
      document.documentElement.lang = 'en';
    };
  }, [locale]);

  const setLocale = useCallback(
    (next: UiLocale) => {
      setLocaleState(next);
      document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
      try {
        localStorage.setItem(LOCALE_COOKIE, next);
      } catch {
        // Non-fatal
      }
      router.refresh();
    },
    [router]
  );

  const value = useMemo(() => {
    const tr = createTranslator(locale);
    return { locale, setLocale, t: tr.t, tn: tr.tn };
  }, [locale, setLocale]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}

export function LanguageToggle() {
  const { locale, setLocale } = useLanguage();
  const next: UiLocale = locale === 'en' ? 'bn' : 'en';

  return (
    <button
      type="button"
      onClick={() => setLocale(next)}
      aria-label={locale === 'en' ? 'Switch interface to Bengali' : 'Switch interface to English'}
      title={locale === 'en' ? 'বাংলা ইন্টারফেসে যান' : 'Switch to English'}
      className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface-2 px-2.5 py-1.5 text-xs font-medium text-ink-2 transition-colors hover:bg-surface-1 hover:text-ink-1"
    >
      <Languages className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
      <span className={locale === 'bn' ? 'font-bengali' : 'font-mono'}>{locale === 'en' ? 'EN' : 'বাংলা'}</span>
    </button>
  );
}
