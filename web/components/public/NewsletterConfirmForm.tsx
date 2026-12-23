'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, MailCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function NewsletterConfirmForm({
  token,
  email,
}: {
  token: string;
  email: string;
}) {
  const [status, setStatus] = useState<'idle' | 'sending' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);
  const doneHeadingRef = useRef<HTMLHeadingElement | null>(null);

  useEffect(() => {
    if (status === 'done') {
      doneHeadingRef.current?.focus();
    }
  }, [status]);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatus('sending');
    try {
      const res = await fetch('/api/newsletter/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
        message?: string;
      };
      if (!res.ok) {
        setStatus('idle');
        setError(
          data.error?.message ||
            data.message ||
            'Could not save your confirmation right now. Please try again.',
        );
        return;
      }
      setStatus('done');
    } catch {
      setStatus('idle');
      setError('Could not save your confirmation right now. Please try again.');
    }
  };

  if (status === 'done') {
    return (
      <>
        <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#165144]/10 dark:bg-[#41B784]/15 text-[#165144] dark:text-[#41B784]">
          <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h1
            ref={doneHeadingRef}
            tabIndex={-1}
            className="text-2xl font-bold font-display text-ink-1 focus:outline-none"
          >
            Subscription confirmed
          </h1>
          <p className="text-sm text-ink-2 leading-relaxed">
            <strong className="font-mono text-ink-1">{email}</strong> is now subscribed
            to monthly ExportOps RMG compliance guides and product updates (once a month).
          </p>
          <p className="text-xs text-ink-3 leading-relaxed">
            Every email includes a one-click unsubscribe link, or you can{' '}
            <Link
              href="/newsletter/unsubscribe"
              className="text-[#165144] dark:text-[#41B784] underline underline-offset-4"
            >
              unsubscribe anytime
            </Link>
            .
          </p>
        </div>
      </>
    );
  }

  return (
    <form onSubmit={handleConfirm} className="space-y-5">
      <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#165144]/10 dark:bg-[#41B784]/15 text-[#165144] dark:text-[#41B784]">
        <MailCheck className="w-6 h-6" aria-hidden="true" />
      </div>
      <div className="space-y-2">
        <h1 className="text-2xl font-bold font-display text-ink-1">Confirm email subscription</h1>
        <p className="text-sm text-ink-2 leading-relaxed">
          Confirm <strong className="font-mono text-ink-1">{email}</strong> to receive monthly
          ExportOps RMG compliance guides and product updates (once a month).
        </p>
      </div>
      <div className="space-y-2">
        <Button type="submit" variant="primary" size="lg" loading={status === 'sending'}>
          {status === 'sending' ? 'Confirming…' : 'Confirm subscription'}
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
