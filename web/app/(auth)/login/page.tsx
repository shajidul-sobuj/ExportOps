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
  KeyRound,
  Lock,
  Mail,
  Wand2,
} from 'lucide-react';
import { createClient, isSupabaseBrowserConfigured } from '@/lib/supabase/client';
import { sanitizeRedirectPath } from '@/lib/auth/roles';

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
  const [error, setError] = useState<string | null>(
    queryError ? decodeURIComponent(queryError) : null
  );
  const [notice, setNotice] = useState<string | null>(null);

  const supabaseReady = isSupabaseBrowserConfigured();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!supabaseReady) {
      setError('Supabase credentials are not configured yet in web/.env.local.');
      return;
    }

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) {
      setError('Enter your work email address.');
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
          <Wand2 className="w-3.5 h-3.5" />
          <span>Magic Link</span>
        </button>
      </div>

      {!supabaseReady && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
          <span>
            Supabase env vars are not set yet. Configure <code>NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to enable live sign-in.
          </span>
        </div>
      )}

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
              placeholder="rafiq@example-garments.com"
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
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm py-2.5 px-4 transition-colors shadow-[0_0_20px_rgba(16,185,129,0.2)]"
        >
          <span>
            {loading
              ? 'Please wait...'
              : mode === 'magic'
                ? 'Send magic link'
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
