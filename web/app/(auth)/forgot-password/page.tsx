'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AlertOctagon, ArrowRight, CheckCircle2, KeyRound, Mail } from 'lucide-react';
import { createClient, isSupabaseBrowserConfigured } from '@/lib/supabase/client';
import { useLanguage } from '@/components/domain/LanguageContext';

export default function ForgotPasswordPage() {
  const { t, locale } = useLanguage();
  const bn = locale === 'bn' ? 'font-bengali leading-relaxed' : '';

  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const supabaseReady = isSupabaseBrowserConfigured();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!supabaseReady) {
      setError(t('auth.service_unavailable'));
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=/reset-password`;
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        email.trim().toLowerCase(),
        { redirectTo }
      );
      if (resetError) {
        setError(resetError.message);
        return;
      }
      setNotice(t('auth.forgot_sent_notice'));
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth.forgot_generic_error'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <span className="w-10 h-10 rounded-xl bg-surface-2 flex items-center justify-center text-ink-2 shrink-0 mt-0.5">
          <KeyRound className="w-5 h-5" aria-hidden="true" />
        </span>
        <div>
          <h1 className={`text-2xl font-bold font-display text-ink-1 ${bn}`}>
            {t('auth.forgot_title')}
          </h1>
          <p className={`mt-1 text-sm text-ink-3 ${bn}`}>
            {t('auth.forgot_subtitle')}
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className={`rounded-xl border border-err-solid/30 bg-err-solid/10 px-3.5 py-2.5 text-sm text-err dark:text-ink-1 flex items-center gap-2 ${bn}`}
        >
          <AlertOctagon className="w-4 h-4 shrink-0 text-err" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className={`rounded-xl border border-ok-solid/30 bg-ok-solid/10 px-3.5 py-2.5 text-sm text-ink-1 flex items-center gap-2 ${bn}`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 text-brand" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="email" className={`block text-xs font-medium text-ink-2 mb-1.5 ${bn}`}>
            {t('auth.email_label')}
          </label>
          <div className="relative">
            <Mail
              className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="email"
              name="email"
              type="email"
              inputMode="email"
              spellCheck={false}
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('auth.email_placeholder')}
              className="w-full rounded-xl bg-surface-2 border border-line-strong pl-10 pr-3.5 py-2.5 text-sm text-ink-1 placeholder:text-ink-3/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 focus-visible:border-brand"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          aria-busy={loading || undefined}
          className={`w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand hover:bg-brand-hover disabled:opacity-50 text-brand-fg font-semibold text-sm py-2.5 px-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1 ${bn}`}
        >
          <span>{loading ? t('auth.forgot_sending') : t('auth.forgot_submit')}</span>
          {!loading && <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />}
        </button>
      </form>

      <p className={`text-center text-xs text-ink-3 ${bn}`}>
        {t('auth.forgot_remembered')}{' '}
        <Link
          href="/login"
          className="text-brand hover:underline font-semibold rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
        >
          {t('auth.back_to_sign_in')}
        </Link>
      </p>
    </div>
  );
}
