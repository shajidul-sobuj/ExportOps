'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AlertCircle, CheckCircle2, MailCheck, RotateCcw } from 'lucide-react';
import {
  CONSENT_REQUIRED_ERROR,
  EMAIL_FORMAT_ERROR,
  isValidEmailAddress,
} from '@/lib/email/newsletter-validation';

type FormStatus = 'idle' | 'sending' | 'pending_confirmation';

export default function FooterNewsletter({
  senderInfo = 'ExportOps (by Team Extokened), Dhaka, Bangladesh',
  wide = false,
}: {
  senderInfo?: string;
  /** Lays the heading and the form side by side from lg up. */
  wide?: boolean;
}) {
  const pathname = usePathname();
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [status, setStatus] = useState<FormStatus>('idle');
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [resending, setResending] = useState(false);
  const [resendNotice, setResendNotice] = useState<string | null>(null);
  const [returnFocusToInput, setReturnFocusToInput] = useState(false);

  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const consentInputRef = useRef<HTMLInputElement | null>(null);
  const pendingHeadingRef = useRef<HTMLHeadingElement | null>(null);

  // Move focus to the pending-state heading when replacing the form so focus is never lost.
  useEffect(() => {
    if (status === 'pending_confirmation') {
      pendingHeadingRef.current?.focus();
    }
  }, [status]);

  // Move focus back to the email input when the user clicks "Correct email address".
  useEffect(() => {
    if (status === 'idle' && returnFocusToInput) {
      emailInputRef.current?.focus();
      setReturnFocusToInput(false);
    }
  }, [status, returnFocusToInput]);

  // Keep footer sign-up low-key on dedicated newsletter pages that already have a form in content.
  if (pathname?.startsWith('/newsletter')) {
    return (
      <div className="space-y-1.5">
        <h2 className="text-sm font-bold font-display text-ink-1">Email updates</h2>
        <p className="text-xs text-ink-2 leading-relaxed">
          Manage your monthly compliance digest above or return to the{' '}
          <Link href="/" className="text-[#165144] dark:text-[#41B784] underline underline-offset-4">
            home page
          </Link>
          .
        </p>
      </div>
    );
  }

  const handleEmailBlur = () => {
    setEmailTouched(true);
    if (email.trim().length > 0 && !isValidEmailAddress(email)) {
      setEmailError(EMAIL_FORMAT_ERROR);
    } else if (emailError && isValidEmailAddress(email)) {
      setEmailError(null);
    }
  };

  const handleEmailChange = (nextValue: string) => {
    setEmail(nextValue);
    if (submitError) setSubmitError(null);
    // Do not show an error on first keystroke; once an error is shown, clear it as soon as format is valid.
    if (emailTouched && emailError && isValidEmailAddress(nextValue)) {
      setEmailError(null);
    }
  };

  const handleConsentChange = (checked: boolean) => {
    setConsent(checked);
    if (checked && consentError) setConsentError(null);
    if (submitError) setSubmitError(null);
  };

  const sendSubscription = async (targetEmail: string, isResend: boolean) => {
    try {
      const res = await fetch('/api/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: targetEmail.trim(), consent: true }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        email?: string;
        message?: string;
      };

      if (!res.ok || !data.ok) {
        const msg =
          data.message ||
          'Sending failed. Your email address has been kept — please try sending again.';
        if (isResend) {
          setResendNotice(msg);
        } else {
          setStatus('idle');
          setSubmitError(msg);
        }
        return;
      }

      const confirmedAddress = data.email || targetEmail.trim();
      setSubmittedEmail(confirmedAddress);
      setEmail(confirmedAddress);
      if (isResend) {
        setResendNotice(`Sent another confirmation email to ${confirmedAddress}.`);
      } else {
        setResendNotice(null);
        setStatus('pending_confirmation');
      }
    } catch {
      const msg = 'Sending failed due to a network error. Your address has been kept — you can send again.';
      if (isResend) {
        setResendNotice(msg);
      } else {
        setStatus('idle');
        setSubmitError(msg);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === 'sending') return;

    setEmailTouched(true);
    setSubmitError(null);

    const emailValid = isValidEmailAddress(email);
    if (!emailValid) {
      setEmailError(EMAIL_FORMAT_ERROR);
    } else {
      setEmailError(null);
    }

    if (!consent) {
      setConsentError(CONSENT_REQUIRED_ERROR);
    } else {
      setConsentError(null);
    }

    if (!emailValid) {
      emailInputRef.current?.focus();
      return;
    }
    if (!consent) {
      consentInputRef.current?.focus();
      return;
    }

    setStatus('sending');
    await sendSubscription(email, false);
  };

  const handleResend = async () => {
    if (resending) return;
    setResending(true);
    setResendNotice(null);
    await sendSubscription(submittedEmail || email, true);
    setResending(false);
  };

  const handleCorrectAddress = () => {
    setSubmitError(null);
    setResendNotice(null);
    setReturnFocusToInput(true);
    setStatus('idle');
  };

  if (status === 'pending_confirmation') {
    return (
      <div
        data-testid="footer-newsletter-pending"
        className="rounded-xl border border-[#165144]/40 dark:border-[#41B784]/45 bg-canvas p-4 space-y-3"
      >
        <div className="flex items-start gap-2.5">
          <MailCheck
            className="w-5 h-5 text-[#165144] dark:text-[#41B784] shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="space-y-1.5 min-w-0">
            <h2
              ref={pendingHeadingRef}
              tabIndex={-1}
              className="text-sm font-bold font-display text-ink-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#165144]/40 dark:focus-visible:ring-[#41B784]/45 rounded"
            >
              We have sent a confirmation email
            </h2>
            <p className="text-xs text-ink-2 leading-relaxed">
              Sent to <strong className="font-mono text-ink-1 break-all">{submittedEmail}</strong>.{' '}
              <strong className="text-ink-1">Your sign-up is not complete yet</strong> — click or
              tap the confirmation button inside that email to finish subscribing.
            </p>
            <p className="text-xs text-ink-3 leading-relaxed">
              Not in your inbox? Check your spam or junk folder, allow up to 2 minutes, and verify
              that your email address is spelled correctly.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={handleResend}
            disabled={resending}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0B1612] text-xs font-semibold transition-colors disabled:opacity-60"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{resending ? 'Sending…' : 'Resend email'}</span>
          </button>

          <button
            type="button"
            onClick={handleCorrectAddress}
            className="inline-flex items-center justify-center h-9 px-3 rounded-lg border border-line-strong bg-surface-2 hover:bg-surface-1 text-ink-1 text-xs font-semibold transition-colors"
          >
            Correct email address
          </button>
        </div>

        {resendNotice && (
          <p aria-live="polite" className="text-xs text-ink-2 flex items-center gap-1.5">
            <CheckCircle2
              className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784] shrink-0"
              aria-hidden="true"
            />
            <span>{resendNotice}</span>
          </p>
        )}
      </div>
    );
  }

  const emailDescribedBy = [
    emailError ? 'footer-newsletter-email-error' : null,
    'footer-newsletter-note',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={wide ? 'grid gap-5 lg:grid-cols-2 lg:gap-12 lg:items-start' : 'space-y-3.5'}>
      <div className="space-y-1.5">
        <h2 className={`font-bold font-display text-ink-1 ${wide ? 'text-base' : 'text-[15px]/[1.35]'}`}>
          Get RMG compliance guides and product updates by email
        </h2>
        <p className="text-xs text-ink-2 leading-relaxed">
          Monthly release notes on rules R01–R28, Bangladesh LC &amp; UD checklists, and OCR
          improvements — once a month. Unsubscribe at any time.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-3">
        <div className="space-y-1.5">
          <label htmlFor="footer-newsletter-email" className="block text-xs font-semibold text-ink-1">
            Email
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              ref={emailInputRef}
              id="footer-newsletter-email"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => handleEmailChange(e.target.value)}
              onBlur={handleEmailBlur}
              aria-invalid={Boolean(emailError)}
              aria-describedby={emailDescribedBy}
              className={`w-full sm:flex-1 min-w-0 h-10 px-3.5 rounded-xl bg-canvas border text-sm text-ink-1 placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-[#165144]/30 dark:focus:ring-[#41B784]/35 ${
                emailError
                  ? 'border-[#B83232] dark:border-[#DD5555]'
                  : 'border-line-strong focus:border-[#165144] dark:focus:border-[#41B784]'
              }`}
            />
            <button
              type="submit"
              disabled={status === 'sending'}
              aria-busy={status === 'sending'}
              className="inline-flex items-center justify-center shrink-0 h-10 px-5 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0B1612] text-xs sm:text-sm font-semibold transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165144]/40 dark:focus-visible:ring-[#41B784]/45"
            >
              {status === 'sending' ? 'Sending…' : 'Subscribe'}
            </button>
          </div>

          {emailError && (
            <p
              id="footer-newsletter-email-error"
              aria-live="polite"
              className="text-xs text-[#B83232] dark:text-rose-300 flex items-center gap-1.5"
            >
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{emailError}</span>
            </p>
          )}
        </div>

        {/* Marketing consent checkbox — never pre-ticked */}
        <div className="space-y-1">
          <div className="flex items-start gap-2">
            <input
              ref={consentInputRef}
              id="footer-newsletter-consent"
              name="consent"
              type="checkbox"
              checked={consent}
              onChange={(e) => handleConsentChange(e.target.checked)}
              aria-invalid={Boolean(consentError)}
              aria-describedby={consentError ? 'footer-newsletter-consent-error' : undefined}
              className="mt-0.5 h-4 w-4 rounded border-line-strong accent-[#165144] dark:accent-[#41B784] shrink-0"
            />
            <label
              htmlFor="footer-newsletter-consent"
              className="text-xs text-ink-2 leading-relaxed cursor-pointer"
            >
              I agree to receive monthly updates by email from {senderInfo}.
            </label>
          </div>

          {consentError && (
            <p
              id="footer-newsletter-consent-error"
              className="text-xs text-[#B83232] dark:text-rose-300 flex items-center gap-1.5"
            >
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{consentError}</span>
            </p>
          )}
        </div>

        {submitError && (
          <p
            id="footer-newsletter-submit-error"
            role="alert"
            className="rounded-lg border border-[#B83232]/35 dark:border-[#DD5555]/40 bg-[#B83232]/10 dark:bg-[#DD5555]/10 px-3 py-2 text-xs text-[#B83232] dark:text-rose-300 leading-relaxed"
          >
            {submitError}
          </p>
        )}

        <p id="footer-newsletter-note" className="text-xs text-ink-3 leading-relaxed">
          A confirmation email will follow to complete your sign-up (double opt-in). Read our{' '}
          <Link
            href="/privacy"
            className="font-medium text-[#165144] dark:text-[#41B784] hover:underline underline-offset-4"
          >
            Privacy Policy
          </Link>
          .
        </p>
      </form>
    </div>
  );
}
