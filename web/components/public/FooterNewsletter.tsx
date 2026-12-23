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
import { useLanguage } from '@/components/domain/LanguageContext';

type FormStatus = 'idle' | 'sending' | 'pending_confirmation';

export default function FooterNewsletter({
  senderInfo = 'ExportOps (by Team Extokened), Dhaka, Bangladesh',
  wide = false,
}: {
  senderInfo?: string;
  /** Lays the heading and the form side by side from lg up. */
  wide?: boolean;
}) {
  const { t, locale } = useLanguage();
  const bn = locale === 'bn' ? 'font-bengali leading-relaxed' : '';
  const pathname = usePathname();
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);
  const [emailInvalid, setEmailInvalid] = useState(false);
  const [consentMissing, setConsentMissing] = useState(false);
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
      <div className={`space-y-1.5 ${bn}`}>
        <h2 className={`text-sm font-bold font-display text-ink-1 ${bn}`}>
          {t('newsletter.compact_heading')}
        </h2>
        <p className="text-xs text-ink-2 leading-relaxed">
          {t('newsletter.compact_body_before')}{' '}
          <Link href="/" className="text-brand underline underline-offset-4">
            {t('newsletter.compact_home_link')}
          </Link>
          {t('newsletter.compact_body_after')}
        </p>
      </div>
    );
  }

  const emailError = emailInvalid ? t('newsletter.error_email_format') : null;
  const consentError = consentMissing ? t('newsletter.error_consent_required') : null;

  const handleEmailBlur = () => {
    setEmailTouched(true);
    if (email.trim().length > 0 && !isValidEmailAddress(email)) {
      setEmailInvalid(true);
    } else if (emailInvalid && isValidEmailAddress(email)) {
      setEmailInvalid(false);
    }
  };

  const handleEmailChange = (nextValue: string) => {
    setEmail(nextValue);
    if (submitError) setSubmitError(null);
    // Do not show an error on first keystroke; once an error is shown, clear it as soon as format is valid.
    if (emailTouched && emailInvalid && isValidEmailAddress(nextValue)) {
      setEmailInvalid(false);
    }
  };

  const handleConsentChange = (checked: boolean) => {
    setConsent(checked);
    if (checked && consentMissing) setConsentMissing(false);
    if (submitError) setSubmitError(null);
  };

  const localizeServerMessage = (raw?: string) => {
    if (!raw) return t('newsletter.error_send_failed');
    if (raw === EMAIL_FORMAT_ERROR) return t('newsletter.error_email_format');
    if (raw === CONSENT_REQUIRED_ERROR) return t('newsletter.error_consent_required');
    return raw;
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
        const msg = localizeServerMessage(data.message);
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
        setResendNotice(t('newsletter.resend_sent', { email: confirmedAddress }));
      } else {
        setResendNotice(null);
        setStatus('pending_confirmation');
      }
    } catch {
      const msg = t('newsletter.error_network');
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
    setEmailInvalid(!emailValid);
    setConsentMissing(!consent);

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
        className={`rounded-xl border border-brand/45 bg-canvas p-4 space-y-3 ${bn}`}
      >
        <div className="flex items-start gap-2.5">
          <MailCheck
            className="w-5 h-5 text-brand shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="space-y-1.5 min-w-0">
            <h2
              ref={pendingHeadingRef}
              tabIndex={-1}
              className={`text-sm font-bold font-display text-ink-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus/45 rounded ${bn}`}
            >
              {t('newsletter.pending_heading')}
            </h2>
            <p className="text-xs text-ink-2 leading-relaxed">
              {t('newsletter.pending_sent_prefix')}{' '}
              <strong className="font-mono text-ink-1 break-all">{submittedEmail}</strong>
              {t('newsletter.pending_sent_suffix')}{' '}
              <strong className="text-ink-1">{t('newsletter.pending_incomplete')}</strong>{' '}
              {t('newsletter.pending_finish')}
            </p>
            <p className="text-xs text-ink-3 leading-relaxed">
              {t('newsletter.pending_spam_hint')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={handleResend}
            disabled={resending}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg bg-brand hover:bg-brand-hover text-brand-fg text-xs font-semibold transition-colors disabled:opacity-60"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{resending ? t('newsletter.sending') : t('newsletter.resend_button')}</span>
          </button>

          <button
            type="button"
            onClick={handleCorrectAddress}
            className="inline-flex items-center justify-center h-9 px-3 rounded-lg border border-line-strong bg-surface-2 hover:bg-surface-1 text-ink-1 text-xs font-semibold transition-colors"
          >
            {t('newsletter.correct_email_button')}
          </button>
        </div>

        {resendNotice && (
          <p aria-live="polite" className="text-xs text-ink-2 flex items-center gap-1.5">
            <CheckCircle2
              className="w-3.5 h-3.5 text-brand shrink-0"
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
    <div
      className={`${wide ? 'grid gap-5 lg:grid-cols-2 lg:gap-12 lg:items-start' : 'space-y-3.5'} ${bn}`}
    >
      <div className="space-y-1.5">
        <h2
          className={`font-bold font-display text-ink-1 ${wide ? 'text-base' : 'text-[15px]/[1.35]'} ${bn}`}
        >
          {t('newsletter.heading')}
        </h2>
        <p className="text-xs text-ink-2 leading-relaxed">
          {t('newsletter.description')}
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-3">
        <div className="space-y-1.5">
          <label htmlFor="footer-newsletter-email" className="block text-xs font-semibold text-ink-1">
            {t('newsletter.email_label')}
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              ref={emailInputRef}
              id="footer-newsletter-email"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              spellCheck={false}
              placeholder={t('newsletter.email_placeholder')}
              value={email}
              onChange={(e) => handleEmailChange(e.target.value)}
              onBlur={handleEmailBlur}
              aria-invalid={Boolean(emailError)}
              aria-describedby={emailDescribedBy}
              className={`w-full sm:flex-1 min-w-0 h-10 px-3.5 rounded-xl bg-canvas border text-sm text-ink-1 placeholder:text-ink-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 ${
                emailError
                  ? 'border-err-solid'
                  : 'border-line-strong focus-visible:border-brand'
              }`}
            />
            <button
              type="submit"
              disabled={status === 'sending'}
              aria-busy={status === 'sending'}
              className="inline-flex items-center justify-center shrink-0 h-10 px-5 rounded-xl bg-brand hover:bg-brand-hover text-brand-fg text-xs sm:text-sm font-semibold transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/45"
            >
              {status === 'sending' ? t('newsletter.sending') : t('newsletter.subscribe_button')}
            </button>
          </div>

          {emailError && (
            <p
              id="footer-newsletter-email-error"
              aria-live="polite"
              className="text-xs text-err flex items-center gap-1.5"
            >
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{emailError}</span>
            </p>
          )}
        </div>

        {/* Marketing consent checkbox — never pre-ticked */}
        <div className="space-y-1">
          <label
            htmlFor="footer-newsletter-consent"
            className="flex items-start gap-2 text-xs text-ink-2 leading-relaxed cursor-pointer"
          >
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
            <span>{t('newsletter.consent_label', { sender: senderInfo })}</span>
          </label>

          {consentError && (
            <p
              id="footer-newsletter-consent-error"
              className="text-xs text-err flex items-center gap-1.5"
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
            className="rounded-lg border border-err-solid/40 bg-err-solid/10 px-3 py-2 text-xs text-err leading-relaxed"
          >
            {submitError}
          </p>
        )}

        <p id="footer-newsletter-note" className="text-xs text-ink-3 leading-relaxed">
          {t('newsletter.double_opt_in_before')}{' '}
          <Link
            href="/privacy"
            className="font-medium text-brand hover:underline underline-offset-4"
          >
            {t('newsletter.privacy_policy_link')}
          </Link>
          {t('newsletter.double_opt_in_after')}
        </p>
      </form>
    </div>
  );
}
