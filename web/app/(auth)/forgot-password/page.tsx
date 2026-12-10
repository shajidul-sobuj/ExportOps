'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AlertOctagon, ArrowRight, CheckCircle2, KeyRound, Mail } from 'lucide-react';
import { createClient, isSupabaseBrowserConfigured } from '@/lib/supabase/client';

export default function ForgotPasswordPage() {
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
      setError('Supabase credentials are not configured yet in web/.env.local.');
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
      setNotice('If an account exists for that email, a password reset link has been sent.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reset email right now.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <span className="w-10 h-10 rounded-xl bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0 mt-0.5">
          <KeyRound className="w-5 h-5" />
        </span>
        <div>
          <h1 className="text-2xl font-bold font-display text-ink-1">Reset your password</h1>
          <p className="mt-1 text-sm text-ink-3">
            Enter your email address and we&apos;ll send you a reset link.
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-700 dark:text-rose-200 flex items-center gap-2"
        >
          <AlertOctagon className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-800 dark:text-emerald-200 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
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
              className="w-full rounded-xl bg-surface-2 border border-line-strong pl-10 pr-3.5 py-2.5 text-sm text-ink-1 placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-[#165144]/30 dark:focus:ring-[#41B784]/35 focus:border-[#165144] dark:focus:border-[#41B784]"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] disabled:opacity-50 text-white dark:text-[#0b1612] font-semibold text-sm py-2.5 px-4 transition-colors"
        >
          <span>{loading ? 'Sending...' : 'Send reset link'}</span>
          {!loading && <ArrowRight className="w-4 h-4" />}
        </button>
      </form>

      <p className="text-center text-xs text-ink-3">
        Remembered your password?{' '}
        <Link href="/login" className="text-[#165144] dark:text-[#41B784] hover:underline font-semibold">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
