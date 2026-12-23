'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EMAIL_FORMAT_ERROR, isValidEmailAddress } from '@/lib/email/newsletter-validation';

export default function NewsletterUnsubscribeForm({
  token,
  verifiedEmail,
  tokenInvalid,
}: {
  token?: string;
  verifiedEmail?: string;
  tokenInvalid?: boolean;
}) {
  const [email, setEmail] = useState(verifiedEmail ?? '');
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(
    tokenInvalid ? 'This unsubscribe link is invalid. Enter your email address below instead.' : null,
  );
  const [status, setStatus] = useState<'idle' | 'sending' | 'done'>('idle');
  const [doneEmail, setDoneEmail] = useState('');
  const doneHeadingRef = useRef<HTMLHeadingElement | null>(null);

  useEffect(() => {
    if (status === 'done') {
      doneHeadingRef.current?.focus();
    }
  }, [status]);

  const handleBlur = () => {
    setTouched(true);
    if (email.trim() && !isValidEmailAddress(email)) {
      setError(EMAIL_FORMAT_ERROR);
    }
  };

  const handleChange = (next: string) => {
    setEmail(next);
    if (touched && error && isValidEmailAddress(next)) {
      setError(null);
    }
  };

  const handleTokenSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    setError(null);
    setStatus('sending');
    try {
      const res = await fetch('/api/newsletter/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        email?: string;
        error?: { message?: string };
        message?: string;
      };
      if (!res.ok) {
        setStatus('idle');
        setError(
          data.error?.message ||
            data.message ||
            'Could not process unsubscribe right now. Please try again.',
        );
        return;
      }
      setDoneEmail(data.email || verifiedEmail || '');
      setStatus('done');
    } catch {
      setStatus('idle');
      setError('Could not process unsubscribe right now. Please try again.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!isValidEmailAddress(email)) {
      setError(EMAIL_FORMAT_ERROR);
      return;
    }

    setError(null);
    setStatus('sending');
    try {
      const res = await fetch('/api/newsletter/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        email?: string;
        error?: { message?: string };
        message?: string;
      };
      if (!res.ok) {
        setStatus('idle');
        setError(
          data.error?.message ||
            data.message ||
            'Could not process unsubscribe right now. Please try again.',
        );
        return;
      }
      setDoneEmail(data.email || email.trim());
      setStatus('done');
    } catch {
      setStatus('idle');
      setError('Could not process unsubscribe right now. Please try again.');
    }
  };

  if (status === 'done') {
    return (
      <div className="space-y-4">
        <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#165144]/10 dark:bg-[#41B784]/15 text-[#165144] dark:text-[#41B784]">
          <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
        </div>
        <h2
          ref={doneHeadingRef}
          tabIndex={-1}
          className="text-xl font-bold font-display text-ink-1 focus:outline-none"
        >
          You are unsubscribed
        </h2>
        <p className="text-sm text-ink-2 leading-relaxed">
          <strong className="font-mono text-ink-1">{doneEmail}</strong> will not receive monthly
          ExportOps newsletter or product update emails. Transactional workspace alerts (if you
          have an active company account) are managed separately in Settings.
        </p>
        <div className="pt-1">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#165144] dark:text-[#41B784] hover:underline underline-offset-4"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to ExportOps home</span>
          </Link>
        </div>
      </div>
    );
  }

  if (token && verifiedEmail) {
    return (
      <form onSubmit={handleTokenSubmit} className="space-y-4">
        <p className="text-sm text-ink-2 leading-relaxed">
          Confirm that you want to unsubscribe{' '}
          <strong className="font-mono text-ink-1">{verifiedEmail}</strong> from monthly ExportOps
          email updates.
        </p>
        <div className="space-y-2">
          <Button type="submit" variant="primary" size="lg" loading={status === 'sending'}>
            {status === 'sending' ? 'Unsubscribing…' : 'Confirm unsubscribe'}
          </Button>
          {error && (
            <p role="alert" className="text-xs text-[#B83232] dark:text-rose-300">
              {error}
            </p>
          )}
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="unsubscribe-email" className="block text-xs font-semibold text-ink-1">
          Email
        </label>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            id="unsubscribe-email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="name@example.com"
            value={email}
            onChange={(e) => handleChange(e.target.value)}
            onBlur={handleBlur}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'unsubscribe-email-error' : undefined}
            className="flex-1 h-11 px-3.5 rounded-xl bg-surface-2 border border-line-strong text-sm text-ink-1 placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-[#165144]/30 dark:focus:ring-[#41B784]/35 focus:border-[#165144] dark:focus:border-[#41B784]"
          />
          <Button type="submit" variant="primary" size="lg" loading={status === 'sending'}>
            {status === 'sending' ? 'Sending…' : 'Unsubscribe'}
          </Button>
        </div>
        {error && (
          <p id="unsubscribe-email-error" role="alert" className="text-xs text-[#B83232] dark:text-rose-300">
            {error}
          </p>
        )}
      </div>
    </form>
  );
}
