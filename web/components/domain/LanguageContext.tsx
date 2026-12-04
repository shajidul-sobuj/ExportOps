'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { Languages } from 'lucide-react';
import { translate, type UiLocale } from '@/lib/i18n/translations';

interface LanguageContextValue {
  locale: UiLocale;
  setLocale: (next: UiLocale) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  locale: 'en',
  setLocale: () => {},
  t: (key) => translate('en', key),
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<UiLocale>('en');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('exportops-lang');
      if (saved === 'bn' || saved === 'en') {
        setLocaleState(saved);
        document.documentElement.lang = saved;
      }
    } catch {
      // Non-fatal
    }
  }, []);

  function setLocale(next: UiLocale) {
    setLocaleState(next);
    document.documentElement.lang = next;
    try {
      localStorage.setItem('exportops-lang', next);
    } catch {
      // Non-fatal
    }
  }

  return (
    <LanguageContext.Provider
      value={{
        locale,
        setLocale,
        t: (key) => translate(locale, key),
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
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
      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-line bg-surface-2 hover:bg-surface-1 text-xs font-medium text-ink-2 hover:text-ink-1 transition-colors"
    >
      <Languages className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
      <span className={locale === 'bn' ? 'font-bengali' : 'font-mono'}>
        {locale === 'en' ? 'EN' : 'বাংলা'}
      </span>
    </button>
  );
}
