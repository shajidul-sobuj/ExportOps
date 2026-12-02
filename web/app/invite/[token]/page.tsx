'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Anchor, CheckCircle2, Mail } from 'lucide-react';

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
    <div className="min-h-screen bg-canvas text-ink-1 flex flex-col justify-center px-4 py-12">
      <div className="max-w-md w-full mx-auto space-y-6">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
            <Anchor className="w-4 h-4 text-emerald-400" />
          </div>
          <span className="text-base font-bold tracking-tight font-display">ExportOps</span>
        </Link>

        <div className="rounded-2xl bg-surface-1 border border-line-strong p-6 sm:p-8 shadow-2xl space-y-5">
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-400">
            <Mail className="w-4 h-4" />
            <span>Team invitation</span>
          </div>

          <div>
            <h1 className="text-2xl font-bold text-ink-1">Join your team on ExportOps</h1>
            <p className="mt-1.5 text-sm text-ink-3">
              Accept this invitation to access your company&apos;s shipments, LCs, and compliance checks.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
            >
              {error}
            </div>
          )}

          {accepted && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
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
                  className="text-center rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm py-2.5 px-4 transition-colors"
                >
                  Sign in
                </Link>
                <Link
                  href={`/signup?next=${encodeURIComponent(nextUrl)}`}
                  className="text-center rounded-lg border border-line-strong bg-surface-2 hover:bg-white/[0.06] text-ink-1 font-medium text-sm py-2.5 px-4 transition-colors"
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
                className="w-full rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm py-2.5 px-4 transition-colors"
              >
                {loading ? 'Joining workspace...' : 'Accept invitation'}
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
