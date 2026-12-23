'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { createClient, isSupabaseBrowserConfigured } from '@/lib/supabase/client';
import { isPasswordLengthValid, MIN_PASSWORD_LENGTH } from '@/lib/auth/password';
import { useLanguage } from '@/components/domain/LanguageContext';

export default function ResetPasswordPage() {
  const router = useRouter();
  const { t, locale } = useLanguage();
  const bn = locale === 'bn' ? 'font-bengali leading-relaxed' : '';

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const supabaseReady = isSupabaseBrowserConfigured();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!isPasswordLengthValid(password)) {
      setError(t('auth.password_min_error', { min: MIN_PASSWORD_LENGTH }));
      return;
    }
    if (password !== confirm) {
      setError(t('auth.reset_mismatch_error'));
      return;
    }
    if (!supabaseReady) {
      setError(t('auth.service_unavailable'));
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { error: updateErr } = await supabase.auth.updateUser({ password });
      if (updateErr) {
        setError(updateErr.message);
        return;
      }
      setDone(true);
      setTimeout(() => {
        router.push('/dashboard');
        router.refresh();
      }, 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth.reset_generic_error'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <span className="w-10 h-10 rounded-xl bg-brand-soft/40 dark:bg-brand-soft/30 border border-brand/20 flex items-center justify-center text-brand shrink-0 mt-0.5">
          <ShieldCheck className="w-5 h-5" aria-hidden="true" />
        </span>
        <div>
          <h1 className={`text-2xl font-bold font-display text-ink-1 ${bn}`}>
            {t('auth.reset_title')}
          </h1>
          <p className={`mt-1 text-sm text-ink-3 ${bn}`}>
            {t('auth.reset_subtitle', { min: MIN_PASSWORD_LENGTH })}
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

      {done ? (
        <div
          role="status"
          className={`rounded-xl border border-ok-solid/30 bg-ok-solid/10 px-4 py-4 text-sm text-ink-1 space-y-2 ${bn}`}
        >
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
            <span>{t('auth.reset_success_title')}</span>
          </div>
          <p className="text-xs opacity-85">{t('auth.reset_success_redirect')}</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="new-password" className={`block text-xs font-medium text-ink-2 mb-1.5 ${bn}`}>
              {t('auth.reset_new_password_label')}
            </label>
            <div className="relative">
              <Lock
                className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="new-password"
                name="password"
                type={showPw ? 'text' : 'password'}
                spellCheck={false}
                autoComplete="new-password"
                required
                minLength={MIN_PASSWORD_LENGTH}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t('auth.signup_password_placeholder', { min: MIN_PASSWORD_LENGTH })}
                className="w-full rounded-xl bg-surface-2 border border-line-strong pl-10 pr-12 py-2.5 text-sm text-ink-1 placeholder:text-ink-3/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 focus-visible:border-brand"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                aria-pressed={showPw}
                aria-label={showPw ? t('auth.hide_password') : t('auth.show_password')}
                className="absolute right-0.5 top-1/2 -translate-y-1/2 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg p-2 text-ink-3 hover:text-ink-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
              >
                {showPw ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="confirm-password" className={`block text-xs font-medium text-ink-2 mb-1.5 ${bn}`}>
              {t('auth.reset_confirm_password_label')}
            </label>
            <div className="relative">
              <Lock
                className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="confirm-password"
                name="confirmPassword"
                type={showPw ? 'text' : 'password'}
                spellCheck={false}
                autoComplete="new-password"
                required
                minLength={MIN_PASSWORD_LENGTH}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder={t('auth.reset_confirm_placeholder')}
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
            <span>{loading ? t('auth.reset_submitting') : t('auth.reset_submit')}</span>
            {!loading && <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />}
          </button>
        </form>
      )}

      <p className={`text-center text-xs text-ink-3 ${bn}`}>
        <Link
          href="/login"
          className="text-brand hover:underline font-medium rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
        >
          {t('auth.back_to_sign_in')}
        </Link>
      </p>
    </div>
  );
}
