'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { EMAIL_FORMAT_ERROR, isValidEmailAddress } from '@/lib/email/newsletter-validation';

export default function NewsletterUnsubscribeForm({
  preVerifiedEmail,
}: {
  preVerifiedEmail?: string;
}) {
  const [email, setEmail] = useState(preVerifiedEmail ?? '');
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'sending' | 'done'>(
    preVerifiedEmail ? 'done' : 'idle',
  );
  const [doneEmail, setDoneEmail] = useState(preVerifiedEmail ?? '');
  const doneHeadingRef = useRef<HTMLHeadingElement | null>(null);

  useEffect(() => {
    if (status === 'done' && !preVerifiedEmail) {
      doneHeadingRef.current?.focus();
    }
  }, [status, preVerifiedEmail]);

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
      const data = (await res.json().catch(() => ({}))) as { email?: string; error?: string; message?: string };
      if (!res.ok) {
        setStatus('idle');
        setError(data.message || 'Could not process unsubscribe right now. Please try again.');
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
          <button
            type="submit"
            disabled={status === 'sending'}
            className="inline-flex items-center justify-center h-11 px-5 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0B1612] text-sm font-semibold transition-colors disabled:opacity-60"
          >
            {status === 'sending' ? 'Sending…' : 'Unsubscribe'}
          </button>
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
