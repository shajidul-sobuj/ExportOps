'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { AlertOctagon, ArrowRight, CheckCircle2, MailCheck } from 'lucide-react';
import BrandLogo from '@/components/domain/BrandLogo';

export default function AcceptInvitePage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const token = params?.token ?? '';

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [accepted, setAccepted] = useState(false);

  async function handleAccept() {
    setError(null);
    setNeedsAuth(false);
    setLoading(true);
    try {
      const res = await fetch('/api/invites/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const data = (await res.json()) as {
        company_id?: string;
        error?: { code?: string; message?: string };
      };

      if (res.status === 401) {
        setNeedsAuth(true);
        return;
      }

      if (!res.ok) {
        setError(data.error?.message ?? 'This invitation is invalid or has expired.');
        return;
      }

      setAccepted(true);
      router.push('/dashboard');
      router.refresh();
    } catch {
      setError('Network error while accepting your invitation.');
    } finally {
      setLoading(false);
    }
  }

  const nextUrl = `/invite/${encodeURIComponent(token)}`;

  return (
    <div className="relative min-h-screen bg-canvas text-ink-1 flex flex-col justify-center px-4 py-12 overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0">
        <div className="absolute inset-0 bg-dot-grid opacity-35" />
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[720px] h-[360px] rounded-full bg-emerald-500/[0.08] blur-[120px]" />
      </div>

      <div className="relative z-10 max-w-md w-full mx-auto space-y-6">
        <Link href="/">
          <BrandLogo size="md" />
        </Link>

        <div className="rounded-2xl bg-surface-1/95 backdrop-blur border border-line-strong p-6 sm:p-8 shadow-2xl space-y-5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <MailCheck className="w-5 h-5" />
          </div>

          <div>
            <h1 className="text-2xl font-bold font-display text-ink-1">
              Join your team on ExportOps
            </h1>
            <p className="mt-1.5 text-sm text-ink-3">
              Accept this invitation to access your company&apos;s shipments, LCs, and compliance checks.
            </p>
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

          {accepted && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>Invitation accepted. Redirecting to your dashboard...</span>
            </div>
          )}

          {needsAuth ? (
            <div className="space-y-3">
              <p className="text-sm text-ink-2">
                Sign in or create an account first, then you&apos;ll be brought right back here to join.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <Link
                  href={`/login?next=${encodeURIComponent(nextUrl)}`}
                  className="text-center rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm py-2.5 px-4 transition-colors"
                >
                  Sign in
                </Link>
                <Link
                  href={`/signup?next=${encodeURIComponent(nextUrl)}`}
                  className="text-center rounded-xl border border-line-strong bg-surface-2 hover:bg-white/[0.06] text-ink-1 font-medium text-sm py-2.5 px-4 transition-colors"
                >
                  Create account
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <button
                type="button"
                disabled={loading || !token || accepted}
                onClick={handleAccept}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm py-2.5 px-4 transition-colors"
              >
                <span>{loading ? 'Joining workspace...' : 'Accept invitation'}</span>
                {!loading && <ArrowRight className="w-4 h-4" />}
              </button>
              <p className="text-center text-xs text-ink-3">
                Need to sign in first?{' '}
                <Link
                  href={`/login?next=${encodeURIComponent(nextUrl)}`}
                  className="text-emerald-400 hover:underline"
                >
                  Sign in
                </Link>{' '}
                or{' '}
                <Link
                  href={`/signup?next=${encodeURIComponent(nextUrl)}`}
                  className="text-emerald-400 hover:underline"
                >
                  sign up
                </Link>
                .
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
