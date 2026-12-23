import React from 'react';
import Link from 'next/link';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import BrandLogo from '@/components/domain/BrandLogo';
import ThemeToggle from '@/components/domain/ThemeToggle';
import { LanguageProvider } from '@/components/domain/LanguageContext';
import { getLocale, getTranslator } from '@/lib/i18n/server';

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const [locale, { t }] = await Promise.all([getLocale(), getTranslator()]);
  const bn = locale === 'bn' ? 'font-bengali leading-relaxed' : '';

  return (
    <LanguageProvider initialLocale={locale}>
      <div
        lang={locale}
        className="relative min-h-screen bg-canvas text-ink-1 flex flex-col justify-between px-4 py-8 overflow-x-hidden"
      >
        <a
          href="#main"
          className={`sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-surface-1 focus:px-3 focus:py-2 focus:text-sm focus:text-ink-1 focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-focus/40 ${bn}`}
        >
          {t('shell.skip_to_content')}
        </a>

        {/* Subtle clean background */}
        <div aria-hidden="true" className="pointer-events-none fixed inset-0">
          <div className="absolute inset-0 bg-dot-grid opacity-20" />
        </div>

        <header className="relative z-10 max-w-md w-full mx-auto flex items-center justify-between gap-3">
          <Link
            href="/"
            className="group rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
          >
            <BrandLogo size="md" />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              href="/"
              className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-ink-3 hover:text-ink-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 ${bn}`}
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('auth.back_to_home')}</span>
            </Link>
          </div>
        </header>

        <main id="main" tabIndex={-1} className="relative z-10 max-w-md w-full mx-auto my-8 focus:outline-none">
          <div className="rounded-2xl bg-surface-1 border border-line-strong p-6 sm:p-8 shadow-sm">
            {children}
          </div>
        </main>

        <footer className="relative z-10 max-w-md w-full mx-auto text-center text-xs text-ink-3 flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-brand shrink-0" aria-hidden="true" />
          <span className={bn}>
            {t('auth.footer_prefix')}{' '}
            <span lang="bn" className="font-bengali leading-relaxed">
              বাংলা
            </span>{' '}
            {t('auth.footer_suffix')}
          </span>
        </footer>
      </div>
    </LanguageProvider>
  );
}
