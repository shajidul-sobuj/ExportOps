'use client';

import React, { Suspense, useEffect, useState } from 'react';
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

const DEMO_HINT_EMAIL = 'demo@exportops.app';
const DEMO_HINT_PASS = 'ExportOps2026!';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeRedirectPath(searchParams.get('next'), '/dashboard');
  const queryError = searchParams.get('error');

  const [mode, setMode] = useState<'password' | 'magic'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [demoEnabled, setDemoEnabled] = useState(!isSupabaseBrowserConfigured());
  const [error, setError] = useState<string | null>(
    queryError ? decodeURIComponent(queryError) : null
  );
  const [notice, setNotice] = useState<string | null>(null);

  const supabaseReady = isSupabaseBrowserConfigured();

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

  async function signInWithDemo(demoEmail: string, demoPassword: string) {
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: demoEmail, password: demoPassword }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: { message?: string } };
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? 'Invalid demo credentials.');
        return;
      }
      router.push(nextPath);
      router.refresh();
    } catch {
      setError('Network error while starting demo session.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) {
      setError('Enter your work email address.');
      return;
    }

    // Route to demo sandbox auth if enabled and using demo email (or when Supabase is not configured)
    if (
      mode === 'password' &&
      demoEnabled &&
      (trimmedEmail === DEMO_HINT_EMAIL || !supabaseReady)
    ) {
      if (!password) {
        setError('Enter your password.');
        return;
      }
      await signInWithDemo(trimmedEmail, password);
      return;
    }

    if (!supabaseReady) {
      setError(
        `Live Supabase auth is not configured yet. Use demo login (${DEMO_HINT_EMAIL} / ${DEMO_HINT_PASS}) for testing.`
      );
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
        setNotice(`We sent a sign-in link to ${trimmedEmail}. Check your inbox to continue.`);
        return;
      }

      if (!password) {
        setError('Enter your password.');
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
      setError(err instanceof Error ? err.message : 'Unable to sign in right now.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold font-display text-ink-1">Sign in to ExportOps</h1>
        <p className="mt-1.5 text-sm text-ink-3">
          Access your company workspace, LC tracker, and shipment checks.
        </p>
      </div>

      {demoEnabled && (
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/[0.08] p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
              <FlaskConical className="w-4 h-4 shrink-0" />
              <span>Demo Testing Account</span>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-surface-1/80 border border-emerald-500/30 text-[10px] font-mono text-emerald-300">
              Appendix B data
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono bg-surface-1/80 border border-line rounded-lg p-2.5 text-ink-2">
            <div>
              <span className="text-[10px] text-ink-3 block font-sans">Email</span>
              <span className="select-all text-ink-1">{DEMO_HINT_EMAIL}</span>
            </div>
            <div>
              <span className="text-[10px] text-ink-3 block font-sans">Password</span>
              <span className="select-all text-ink-1">{DEMO_HINT_PASS}</span>
            </div>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setMode('password');
              setEmail(DEMO_HINT_EMAIL);
              setPassword(DEMO_HINT_PASS);
              void signInWithDemo(DEMO_HINT_EMAIL, DEMO_HINT_PASS);
            }}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-50 text-emerald-200 font-semibold text-xs py-2 px-3 transition-colors"
          >
            <FlaskConical className="w-3.5 h-3.5" />
            <span>{loading ? 'Signing into demo...' : 'Sign in with demo account'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div
        role="tablist"
        aria-label="Sign-in method"
        className="grid grid-cols-2 rounded-xl bg-surface-2 p-1 border border-line"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'password'}
          onClick={() => {
            setMode('password');
            setError(null);
            setNotice(null);
          }}
          className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg transition-colors ${
            mode === 'password'
              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
              : 'text-ink-3 hover:text-ink-1'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>Email &amp; Password</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'magic'}
          onClick={() => {
            setMode('magic');
            setError(null);
            setNotice(null);
          }}
          className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg transition-colors ${
            mode === 'magic'
              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
              : 'text-ink-3 hover:text-ink-1'
          }`}
        >
          <Send className="w-3.5 h-3.5" />
          <span>Email Link</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200 flex items-center gap-2"
        >
          <AlertOctagon className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-200 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{notice}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="email" className="block text-xs font-medium text-ink-2 mb-1.5">
            Work email
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="demo@exportops.app"
              className="w-full rounded-xl bg-surface-2 border border-line-strong pl-10 pr-3.5 py-2.5 text-sm text-ink-1 placeholder:text-ink-3/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
            />
          </div>
        </div>

        {mode === 'password' && (
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="password" className="block text-xs font-medium text-ink-2">
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-xs text-emerald-400 hover:text-emerald-300"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••"
                className="w-full rounded-xl bg-surface-2 border border-line-strong pl-10 pr-10 py-2.5 text-sm text-ink-1 placeholder:text-ink-3/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-3 hover:text-ink-1 p-1"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] disabled:opacity-50 text-white dark:text-[#0b1612] font-semibold text-sm py-2.5 px-4 transition-colors"
        >
          <span>
            {loading
              ? 'Please wait...'
              : mode === 'magic'
                ? 'Send sign-in link'
                : 'Sign in'}
          </span>
          {!loading && <ArrowRight className="w-4 h-4" />}
        </button>
      </form>

      <p className="text-center text-xs text-ink-3">
        New to ExportOps?{' '}
        <Link
          href={nextPath !== '/dashboard' ? `/signup?next=${encodeURIComponent(nextPath)}` : '/signup'}
          className="text-emerald-400 hover:text-emerald-300 font-medium"
        >
          Start your free 30-day pilot
        </Link>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="text-sm text-ink-3">Loading sign-in form...</div>}>
      <LoginForm />
    </Suspense>
  );
}
