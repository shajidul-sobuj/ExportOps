'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertOctagon,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Database,
  FolderPlus,
  Loader2,
  LogOut,
} from 'lucide-react';
import BrandLogo from '@/components/domain/BrandLogo';
import ThemeToggle from '@/components/domain/ThemeToggle';
import { useLanguage } from '@/components/domain/LanguageContext';

export default function OnboardingPage() {
  const router = useRouter();
  const { t, locale } = useLanguage();
  const bn = locale === 'bn' ? 'font-bengali leading-relaxed' : '';

  const [step, setStep] = useState<1 | 2>(1);
  const [companyName, setCompanyName] = useState('');
  const [legalName, setLegalName] = useState('');
  const [createdName, setCreatedName] = useState('');
  const [loading, setLoading] = useState(false);
  const [sampleLoading, setSampleLoading] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sampleError, setSampleError] = useState<string | null>(null);

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await fetch('/auth/signout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      });
    } catch {
      // Navigate to /login even if request was interrupted
    }
    window.location.assign('/login');
  }

  async function handleCreateCompany(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (companyName.trim().length < 2) {
      setError(t('onboarding.company_name_error'));
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/company', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: companyName.trim(),
          legal_name: legalName.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        company_id?: string;
        name?: string;
        error?: { message?: string };
      };
      if (!res.ok) {
        setError(data.error?.message ?? t('onboarding.create_error'));
        return;
      }

      setCreatedName(data.name ?? companyName.trim());
      setSampleError(null);
      setStep(2);
    } catch {
      setError(t('onboarding.network_error'));
    } finally {
      setLoading(false);
    }
  }

  async function handleLoadSampleData() {
    if (sampleLoading || loading) return;
    setSampleError(null);
    setSampleLoading(true);
    try {
      const res = await fetch('/api/sample-data', { method: 'POST' });
      const data = (await res.json().catch(() => ({}))) as {
        loaded?: boolean;
        error?: { message?: string };
      };
      if (!res.ok) {
        setSampleError(data.error?.message ?? t('onboarding.sample_error'));
        return;
      }
      router.push('/dashboard');
      router.refresh();
    } catch {
      setSampleError(t('onboarding.sample_network_error'));
    } finally {
      setSampleLoading(false);
    }
  }

  return (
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

      <div aria-hidden="true" className="pointer-events-none fixed inset-0">
        <div className="absolute inset-0 bg-dot-grid opacity-20" />
      </div>

      <header className="relative z-10 max-w-lg w-full mx-auto flex items-center justify-between gap-3">
        <BrandLogo size="md" />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            disabled={signingOut}
            onClick={() => void handleSignOut()}
            className={`inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface-2 hover:bg-surface-1 px-2.5 py-2 text-xs font-medium text-ink-2 hover:text-ink-1 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 ${bn}`}
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{t('nav.sign_out')}</span>
          </button>
        </div>
      </header>

      <main
        id="main"
        tabIndex={-1}
        className="relative z-10 max-w-lg w-full mx-auto my-8 space-y-5 focus:outline-none"
      >
        <div
          aria-label={t('onboarding.steps_label')}
          className="flex items-center justify-end gap-2 text-xs font-mono text-ink-3"
        >
          <span
            aria-current={step === 1 ? 'step' : undefined}
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border ${
              step === 1
                ? 'bg-brand-soft/40 dark:bg-brand/15 border-brand/40 text-brand font-semibold'
                : 'bg-ok-solid/15 border-ok-solid/40 text-ok font-medium'
            } ${bn}`}
          >
            {step === 2 && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
            <span>{t('onboarding.step_1_short')}</span>
          </span>
          <span aria-hidden="true">→</span>
          <span
            aria-current={step === 2 ? 'step' : undefined}
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border ${
              step === 2
                ? 'bg-brand-soft/40 dark:bg-brand/15 border-brand/40 text-brand font-semibold'
                : 'bg-surface-2 border-line text-ink-3'
            } ${bn}`}
          >
            <span>{t('onboarding.step_2_short')}</span>
          </span>
        </div>

        <div className="rounded-2xl bg-surface-1 border border-line-strong p-6 sm:p-8 shadow-sm">
          {step === 1 ? (
            <div className="space-y-6">
              <div className={`flex items-center gap-2 text-xs font-medium text-brand ${bn}`}>
                <Building2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t('onboarding.step_1_eyebrow')}</span>
              </div>

              <div>
                <h1 className={`text-2xl font-bold font-display text-ink-1 ${bn}`}>
                  {t('onboarding.step_1_title')}
                </h1>
                <p className={`mt-1.5 text-sm text-ink-3 ${bn}`}>
                  {t('onboarding.step_1_subtitle')}
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className={`rounded-xl border border-err-solid/30 bg-err-solid/10 px-3.5 py-2.5 text-sm text-ink-1 flex items-center gap-2 ${bn}`}
                >
                  <AlertOctagon className="w-4 h-4 shrink-0 text-err" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleCreateCompany} className="space-y-4">
                <div>
                  <label
                    htmlFor="companyName"
                    className={`block text-xs font-medium text-ink-2 mb-1.5 ${bn}`}
                  >
                    {t('onboarding.company_name_label')} <span className="text-err">*</span>
                  </label>
                  <div className="relative">
                    <Building2
                      className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="companyName"
                      name="companyName"
                      type="text"
                      autoComplete="organization"
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder={t('onboarding.company_name_placeholder')}
                      className="w-full rounded-xl bg-surface-2 border border-line-strong pl-10 pr-3.5 py-2.5 text-sm text-ink-1 placeholder:text-ink-3/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 focus-visible:border-brand"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="legalName"
                    className={`block text-xs font-medium text-ink-2 mb-1.5 ${bn}`}
                  >
                    {t('onboarding.legal_name_label')}{' '}
                    <span className="text-ink-3">{t('onboarding.optional')}</span>
                  </label>
                  <input
                    id="legalName"
                    name="legalName"
                    type="text"
                    autoComplete="organization"
                    value={legalName}
                    onChange={(e) => setLegalName(e.target.value)}
                    placeholder={t('onboarding.legal_name_placeholder')}
                    className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 placeholder:text-ink-3/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 focus-visible:border-brand"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  aria-busy={loading || undefined}
                  className={`w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand hover:bg-brand-hover disabled:opacity-50 text-brand-fg font-semibold text-sm py-2.5 px-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1 ${bn}`}
                >
                  <span>{loading ? t('onboarding.creating') : t('onboarding.create_submit')}</span>
                  {!loading && <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />}
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-6">
              <div className={`flex items-center gap-2 text-xs font-medium text-brand ${bn}`}>
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t('onboarding.step_2_eyebrow')}</span>
              </div>

              <div className="flex items-start gap-3">
                <span className="w-10 h-10 rounded-xl bg-surface-2 border border-line flex items-center justify-center text-brand shrink-0 mt-0.5">
                  <Building2 className="w-5 h-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h1 className={`text-2xl font-bold font-display text-ink-1 ${bn}`}>
                    {t('onboarding.welcome_title', { company: createdName })}
                  </h1>
                  <p className={`mt-1 text-sm text-ink-3 ${bn}`}>
                    {t('onboarding.welcome_subtitle')}
                  </p>
                </div>
              </div>

              {sampleError && (
                <div
                  role="alert"
                  className={`rounded-xl border border-err-solid/30 bg-err-solid/10 px-3.5 py-2.5 text-sm text-ink-1 flex items-center gap-2 ${bn}`}
                >
                  <AlertOctagon className="w-4 h-4 shrink-0 text-err" aria-hidden="true" />
                  <span>{sampleError}</span>
                </div>
              )}

              <div className="space-y-3">
                <button
                  type="button"
                  disabled={loading || sampleLoading}
                  onClick={() => {
                    router.push('/dashboard');
                    router.refresh();
                  }}
                  className={`w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand hover:bg-brand-hover disabled:opacity-50 text-brand-fg font-semibold text-sm py-3 px-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1 ${bn}`}
                >
                  <FolderPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t('onboarding.start_blank')}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  disabled={loading || sampleLoading}
                  aria-busy={sampleLoading || undefined}
                  onClick={() => void handleLoadSampleData()}
                  className={`w-full inline-flex items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface-2 hover:bg-surface-1 disabled:opacity-50 text-ink-2 hover:text-ink-1 text-xs font-medium py-2.5 px-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 ${bn}`}
                >
                  {sampleLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-brand shrink-0" aria-hidden="true" />
                  ) : (
                    <Database className="w-3.5 h-3.5 text-ink-3 shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    {sampleLoading ? t('onboarding.loading_sample') : t('onboarding.start_sample')}
                  </span>
                </button>

                <p className={`text-center text-[11px] text-ink-3 ${bn}`}>
                  {t('onboarding.sample_hint')}
                </p>
              </div>
            </div>
          )}
        </div>
      </main>

      <div aria-hidden="true" />
    </div>
  );
}
