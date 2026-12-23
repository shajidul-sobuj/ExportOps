'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  User,
} from 'lucide-react';
import { createClient, isSupabaseBrowserConfigured } from '@/lib/supabase/client';
import { sanitizeRedirectPath } from '@/lib/auth/roles';
import { isPasswordLengthValid, MIN_PASSWORD_LENGTH } from '@/lib/auth/password';
import { useLanguage } from '@/components/domain/LanguageContext';

function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t, locale } = useLanguage();
  const bn = locale === 'bn' ? 'font-bengali leading-relaxed' : '';

  const nextPath = sanitizeRedirectPath(searchParams.get('next'), '/dashboard');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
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

    if (fullName.trim().length < 2) {
      setError(t('auth.signup_fullname_error'));
      return;
    }

    if (!isPasswordLengthValid(password)) {
      setError(t('auth.password_min_error', { min: MIN_PASSWORD_LENGTH }));
      return;
    }

    if (!acceptedTerms) {
      setError(t('auth.signup_terms_error'));
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          emailRedirectTo: redirectTo,
          data: {
            full_name: fullName.trim(),
            terms_accepted_at: new Date().toISOString(),
          },
        },
      });

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      if (data.session) {
        router.push(nextPath);
        router.refresh();
        return;
      }

      setNotice(t('auth.signup_created_notice', { email: email.trim().toLowerCase() }));
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth.signup_generic_error'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className={`text-2xl font-bold font-display text-ink-1 ${bn}`}>
          {t('auth.signup_title')}
        </h1>
        <p className={`mt-1.5 text-sm text-ink-3 ${bn}`}>
          {t('auth.signup_subtitle')}
        </p>
      </div>

      {!supabaseReady && (
        <div
          role="status"
          className={`rounded-xl border border-warn-solid/40 bg-warn-solid/10 px-3.5 py-2.5 text-xs text-ink-1 flex items-start gap-2 ${bn}`}
        >
          <AlertTriangle className="w-4 h-4 shrink-0 text-warn mt-0.5" aria-hidden="true" />
          <span>{t('auth.signup_unavailable_banner')}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className={`rounded-xl border border-err-solid/30 bg-err-solid/10 px-3.5 py-2.5 text-sm text-ink-1 flex items-center gap-2 ${bn}`}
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
          <label htmlFor="fullName" className={`block text-xs font-medium text-ink-2 mb-1.5 ${bn}`}>
            {t('auth.signup_fullname_label')}
          </label>
          <div className="relative">
            <User
              className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="fullName"
              name="fullName"
              type="text"
              autoComplete="name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={t('auth.signup_fullname_placeholder')}
              className="w-full rounded-xl bg-surface-2 border border-line-strong pl-10 pr-3.5 py-2.5 text-sm text-ink-1 placeholder:text-ink-3/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 focus-visible:border-brand"
            />
          </div>
        </div>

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

        <div>
          <label htmlFor="password" className={`block text-xs font-medium text-ink-2 mb-1.5 ${bn}`}>
            {t('auth.signup_password_label', { min: MIN_PASSWORD_LENGTH })}
          </label>
          <div className="relative">
            <Lock
              className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              spellCheck={false}
              autoComplete="new-password"
              minLength={MIN_PASSWORD_LENGTH}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t('auth.signup_password_placeholder', { min: MIN_PASSWORD_LENGTH })}
              className="w-full rounded-xl bg-surface-2 border border-line-strong pl-10 pr-12 py-2.5 text-sm text-ink-1 placeholder:text-ink-3/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 focus-visible:border-brand"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-pressed={showPassword}
              aria-label={showPassword ? t('auth.hide_password') : t('auth.show_password')}
              className="absolute right-0.5 top-1/2 -translate-y-1/2 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg p-2 text-ink-3 hover:text-ink-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Eye className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <label className={`flex items-start gap-2.5 text-xs text-ink-3 cursor-pointer ${bn}`}>
          <input
            type="checkbox"
            checked={acceptedTerms}
            onChange={(e) => setAcceptedTerms(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-line-strong bg-surface-2 accent-[#165144] dark:accent-[#41B784] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
          />
          <span>
            {t('auth.signup_terms_prefix')}{' '}
            <Link href="/terms" className="text-brand hover:underline">
              {t('auth.signup_terms_link')}
            </Link>{' '}
            {t('auth.signup_terms_and')}{' '}
            <Link href="/privacy" className="text-brand hover:underline">
              {t('auth.signup_privacy_link')}
            </Link>
            .
          </span>
        </label>

        <button
          type="submit"
          disabled={loading}
          aria-busy={loading || undefined}
          className={`w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand hover:bg-brand-hover disabled:opacity-50 text-brand-fg font-semibold text-sm py-2.5 px-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1 ${bn}`}
        >
          <span>{loading ? t('auth.signup_submitting') : t('auth.signup_submit')}</span>
          {!loading && <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />}
        </button>
      </form>

      <p className={`text-center text-xs text-ink-3 ${bn}`}>
        {t('auth.signup_have_account')}{' '}
        <Link
          href={nextPath !== '/dashboard' ? `/login?next=${encodeURIComponent(nextPath)}` : '/login'}
          className="text-brand hover:underline font-medium rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
        >
          {t('auth.signup_sign_in')}
        </Link>
      </p>
    </div>
  );
}

function SignupFallback() {
  const { t } = useLanguage();
  return <div className="text-sm text-ink-3">{t('auth.signup_loading')}</div>;
}

export default function SignupPage() {
  return (
    <Suspense fallback={<SignupFallback />}>
      <SignupForm />
    </Suspense>
  );
}
