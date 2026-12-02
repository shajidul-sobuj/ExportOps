'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient, isSupabaseBrowserConfigured } from '@/lib/supabase/client';
import { sanitizeRedirectPath } from '@/lib/auth/roles';

const MIN_PASSWORD_LENGTH = 10;

function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeRedirectPath(searchParams.get('next'), '/onboarding');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
      setError('Supabase credentials are not configured yet in web/.env.local.');
      return;
    }

    if (fullName.trim().length < 2) {
      setError('Enter your full name.');
      return;
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }

    if (!acceptedTerms) {
      setError('Please accept the Terms of Service and Privacy Policy to create an account.');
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

      setNotice(
        `Account created. Check ${email.trim().toLowerCase()} for the confirmation link before signing in.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account right now.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink-1">Create your account</h1>
        <p className="mt-1.5 text-sm text-ink-3">
          Start your free 30-day pilot — 20 shipments, 100 documents, 3 seats.
        </p>
      </div>

      {!supabaseReady && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
          Supabase env vars are not set yet. Configure <code>NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
          <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to enable live sign-up.
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-200"
        >
          {notice}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="fullName" className="block text-xs font-medium text-ink-2 mb-1.5">
            Full name
          </label>
          <input
            id="fullName"
            name="fullName"
            type="text"
            autoComplete="name"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Rafiqul Islam"
            className="w-full rounded-lg bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 placeholder:text-ink-3/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
          />
        </div>

        <div>
          <label htmlFor="email" className="block text-xs font-medium text-ink-2 mb-1.5">
            Work email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="rafiq@example-garments.com"
            className="w-full rounded-lg bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 placeholder:text-ink-3/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
          />
        </div>

        <div>
          <label htmlFor="password" className="block text-xs font-medium text-ink-2 mb-1.5">
            Password (minimum 10 characters)
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={MIN_PASSWORD_LENGTH}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 10 characters"
            className="w-full rounded-lg bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 placeholder:text-ink-3/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
          />
        </div>

        <label className="flex items-start gap-2.5 text-xs text-ink-3 cursor-pointer">
          <input
            type="checkbox"
            checked={acceptedTerms}
            onChange={(e) => setAcceptedTerms(e.target.checked)}
            className="mt-0.5 rounded border-line-strong bg-surface-2 text-emerald-500 focus:ring-emerald-500/50"
          />
          <span>
            I agree to the{' '}
            <Link href="/terms" className="text-emerald-400 hover:underline">
              Terms of Service
            </Link>{' '}
            and{' '}
            <Link href="/privacy" className="text-emerald-400 hover:underline">
              Privacy Policy
            </Link>
            .
          </span>
        </label>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm py-2.5 px-4 transition-colors"
        >
          {loading ? 'Creating account...' : 'Create account'}
        </button>
      </form>

      <p className="text-center text-xs text-ink-3">
        Already have an account?{' '}
        <Link
          href={nextPath !== '/onboarding' ? `/login?next=${encodeURIComponent(nextPath)}` : '/login'}
          className="text-emerald-400 hover:text-emerald-300 font-medium"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="text-sm text-ink-3">Loading sign-up form...</div>}>
      <SignupForm />
    </Suspense>
  );
}
