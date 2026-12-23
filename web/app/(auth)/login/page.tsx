'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  FlaskConical,
  KeyRound,
  Lock,
  Mail,
  Send,
} from 'lucide-react';
import { createClient, isSupabaseBrowserConfigured } from '@/lib/supabase/client';
import { sanitizeRedirectPath } from '@/lib/auth/roles';
import { useLanguage } from '@/components/domain/LanguageContext';

const DEMO_HINT_EMAIL = 'demo@exportops.app';
const DEMO_HINT_PASS = 'ExportOps2026!';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t, locale } = useLanguage();
  const bn = locale === 'bn' ? 'font-bengali leading-relaxed' : '';

  const nextPath = sanitizeRedirectPath(searchParams.get('next'), '/dashboard');
  const queryError = searchParams.get('error');
  const isDemoIntent = searchParams.get('demo') === '1' || searchParams.get('from') === 'demo';

  const [mode, setMode] = useState<'password' | 'magic'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoEnabled, setDemoEnabled] = useState(!isSupabaseBrowserConfigured());
  const [error, setError] = useState<string | null>(
    queryError ? decodeURIComponent(queryError) : null
  );
  const [notice, setNotice] = useState<string | null>(null);

  const passwordTabRef = useRef<HTMLButtonElement>(null);
  const magicTabRef = useRef<HTMLButtonElement>(null);

  const supabaseReady = isSupabaseBrowserConfigured();
  const busy = loading || demoLoading;

  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/demo', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { enabled?: boolean } | null) => {
        if (!cancelled && json && typeof json.enabled === 'boolean') {
          setDemoEnabled(json.enabled);
        }
      })
      .catch(() => {
        // Ignore network errors
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function selectTab(nextMode: 'password' | 'magic', moveFocus = false) {
    setMode(nextMode);
    setError(null);
    setNotice(null);
    if (moveFocus) {
      const target = nextMode === 'password' ? passwordTabRef.current : magicTabRef.current;
      target?.focus();
    }
  }

  function handleTabKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      selectTab(mode === 'password' ? 'magic' : 'password', true);
    } else if (e.key === 'Home') {
      e.preventDefault();
      selectTab('password', true);
    } else if (e.key === 'End') {
      e.preventDefault();
      selectTab('magic', true);
    }
  }

  async function signInWithDemo(demoEmail: string, demoPassword: string, fromDemoButton = false) {
    setError(null);
    setNotice(null);
    if (fromDemoButton) setDemoLoading(true);
    else setLoading(true);
    try {
      const res = await fetch('/api/auth/demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: demoEmail, password: demoPassword }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: { message?: string } };
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? t('auth.demo_invalid_error'));
        return;
      }
      router.push(nextPath);
      router.refresh();
    } catch {
      setError(t('auth.demo_network_error'));
    } finally {
      setLoading(false);
      setDemoLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) {
      setError(t('auth.login_email_required'));
      return;
    }

    // Route to demo sandbox auth if enabled and using demo email (or when live auth is not configured)
    if (
      mode === 'password' &&
      demoEnabled &&
      (trimmedEmail === DEMO_HINT_EMAIL || !supabaseReady)
    ) {
      if (!password) {
        setError(t('auth.login_password_required'));
        return;
      }
      await signInWithDemo(trimmedEmail, password);
      return;
    }

    if (!supabaseReady) {
      setError(demoEnabled ? t('auth.sign_in_unavailable_demo') : t('auth.service_unavailable'));
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();

      if (mode === 'magic') {
        const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
        const { error: otpError } = await supabase.auth.signInWithOtp({
          email: trimmedEmail,
          options: { emailRedirectTo: redirectTo },
        });
        if (otpError) {
          setError(otpError.message);
          return;
        }
        setNotice(t('auth.login_magic_sent', { email: trimmedEmail }));
        return;
      }

      if (!password) {
        setError(t('auth.login_password_required'));
        return;
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (signInError) {
        setError(signInError.message);
        return;
      }

      router.push(nextPath);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth.login_generic_error'));
    } finally {
      setLoading(false);
    }
  }

  const activePanelId = mode === 'password' ? 'login-panel-password' : 'login-panel-magic';
  const activeTabId = mode === 'password' ? 'login-tab-password' : 'login-tab-magic';

  return (
    <div className="space-y-6">
      <div>
        <h1 className={`text-2xl font-bold font-display text-ink-1 ${bn}`}>
          {t('auth.login_title')}
        </h1>
        <p className={`mt-1.5 text-sm text-ink-3 ${bn}`}>
          {t('auth.login_subtitle')}
        </p>
      </div>

      {demoEnabled && (
        <div
          data-testid="demo-callout"
          data-prominent={isDemoIntent ? 'true' : 'false'}
          className={`rounded-xl border p-4 space-y-3 ${
            isDemoIntent
              ? 'border-brand/40 bg-brand-soft/35 dark:bg-brand/15'
              : 'border-brand/25 bg-brand-soft/20 dark:bg-brand/10'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 space-y-1">
              <span className={`inline-flex items-center gap-1.5 text-xs font-semibold text-brand ${bn}`}>
                <FlaskConical className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t('auth.demo_badge')}</span>
              </span>
              {isDemoIntent && (
                <p className={`text-sm font-semibold text-ink-1 ${bn}`}>
                  {t('auth.demo_prominent_title')}
                </p>
              )}
              <p className={`text-xs text-ink-2 ${bn}`}>
                {isDemoIntent ? t('auth.demo_prominent_desc') : t('auth.demo_callout_desc')}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            aria-busy={demoLoading || undefined}
            onClick={() => {
              setMode('password');
              setEmail(DEMO_HINT_EMAIL);
              setPassword(DEMO_HINT_PASS);
              void signInWithDemo(DEMO_HINT_EMAIL, DEMO_HINT_PASS, true);
            }}
            className={`w-full inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1 ${
              isDemoIntent
                ? 'bg-brand hover:bg-brand-hover text-brand-fg text-sm py-2.5 px-4 shadow-sm'
                : 'border border-brand/35 bg-surface-1 hover:bg-surface-2 text-brand text-xs py-2.5 px-3.5'
            } ${bn}`}
          >
            <span>{demoLoading ? t('auth.demo_opening') : t('auth.demo_open_cta')}</span>
            {!demoLoading && <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />}
          </button>

          <p className="font-mono text-[11px] text-ink-3 text-center">{DEMO_HINT_EMAIL}</p>
        </div>
      )}

      {demoEnabled && (
        <div className="relative flex items-center" aria-hidden="true">
          <div className="flex-1 border-t border-line" />
          <span className={`px-3 text-xs text-ink-3 ${bn}`}>
            {t('auth.login_or_work_account')}
          </span>
          <div className="flex-1 border-t border-line" />
        </div>
      )}

      <div
        role="tablist"
        aria-label={t('auth.login_method_label')}
        className="grid grid-cols-2 rounded-xl bg-surface-2 p-1 border border-line"
      >
        <button
          ref={passwordTabRef}
          id="login-tab-password"
          type="button"
          role="tab"
          aria-selected={mode === 'password'}
          aria-controls="login-panel-password"
          tabIndex={mode === 'password' ? 0 : -1}
          onClick={() => selectTab('password')}
          onKeyDown={handleTabKeyDown}
          className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 ${
            mode === 'password'
              ? 'bg-ok-solid/10 text-brand border border-brand/30'
              : 'text-ink-3 hover:text-ink-1'
          } ${bn}`}
        >
          <KeyRound className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{t('auth.login_tab_password')}</span>
        </button>
        <button
          ref={magicTabRef}
          id="login-tab-magic"
          type="button"
          role="tab"
          aria-selected={mode === 'magic'}
          aria-controls="login-panel-magic"
          tabIndex={mode === 'magic' ? 0 : -1}
          onClick={() => selectTab('magic')}
          onKeyDown={handleTabKeyDown}
          className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 ${
            mode === 'magic'
              ? 'bg-ok-solid/10 text-brand border border-brand/30'
              : 'text-ink-3 hover:text-ink-1'
          } ${bn}`}
        >
          <Send className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{t('auth.login_tab_magic')}</span>
        </button>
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

      {notice && (
        <div
          role="status"
          className={`rounded-xl border border-ok-solid/30 bg-ok-solid/10 px-3.5 py-2.5 text-sm text-ink-1 flex items-center gap-2 ${bn}`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 text-brand" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      <div role="tabpanel" id={activePanelId} aria-labelledby={activeTabId}>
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

          {mode === 'password' && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="password" className={`block text-xs font-medium text-ink-2 ${bn}`}>
                  {t('auth.password_label')}
                </label>
                <Link
                  href="/forgot-password"
                  className={`text-xs text-brand hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 ${bn}`}
                >
                  {t('auth.login_forgot_password')}
                </Link>
              </div>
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
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••"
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
          )}

          <button
            type="submit"
            disabled={busy}
            aria-busy={loading || undefined}
            className={`w-full inline-flex items-center justify-center gap-2 rounded-xl font-semibold text-sm py-2.5 px-4 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1 ${
              demoEnabled && isDemoIntent
                ? 'border border-line-strong bg-surface-2 hover:bg-surface-1 text-ink-1'
                : 'bg-brand hover:bg-brand-hover text-brand-fg'
            } ${bn}`}
          >
            <span>
              {loading
                ? t('auth.please_wait')
                : mode === 'magic'
                  ? t('auth.login_submit_magic')
                  : t('auth.login_submit_password')}
            </span>
            {!loading && <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />}
          </button>
        </form>
      </div>

      <p className={`text-center text-xs text-ink-3 ${bn}`}>
        {t('auth.login_new_prompt')}{' '}
        <Link
          href={nextPath !== '/dashboard' ? `/signup?next=${encodeURIComponent(nextPath)}` : '/signup'}
          className="text-brand hover:underline font-medium rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
        >
          {t('auth.login_start_pilot')}
        </Link>
      </p>
    </div>
  );
}

function LoginFallback() {
  const { t } = useLanguage();
  return <div className="text-sm text-ink-3">{t('auth.login_loading')}</div>;
}

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginFallback />}>
      <LoginForm />
    </Suspense>
  );
}
