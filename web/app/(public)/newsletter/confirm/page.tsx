import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertCircle, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { confirmNewsletterSubscriber, verifyNewsletterToken } from '@/lib/email/newsletter';

export const metadata: Metadata = {
  title: 'Confirm email subscription',
  description: 'Complete double opt-in confirmation for monthly ExportOps compliance guides and product updates.',
  robots: { index: false, follow: false },
};

export default async function NewsletterConfirmPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const result = token ? verifyNewsletterToken(token, 'confirm') : { valid: false as const, reason: 'invalid' as const };
  const saveResult = result.valid ? await confirmNewsletterSubscriber(result.email) : null;
  const confirmed = result.valid && saveResult?.ok === true;
  const saveFailed = result.valid && !confirmed;

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-20">
      <div className="rounded-2xl border border-line bg-surface-1 p-6 sm:p-8 space-y-5">
        {confirmed && result.valid ? (
          <>
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#165144]/10 dark:bg-[#41B784]/15 text-[#165144] dark:text-[#41B784]">
              <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl font-bold font-display text-ink-1">Subscription confirmed</h1>
              <p className="text-sm text-ink-2 leading-relaxed">
                <strong className="font-mono text-ink-1">{result.email}</strong> is now subscribed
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
        ) : (
          <>
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#B83232]/10 dark:bg-[#DD5555]/15 text-[#B83232] dark:text-rose-300">
              <AlertCircle className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl font-bold font-display text-ink-1">
                {saveFailed
                  ? 'Could not save confirmation'
                  : !result.valid && result.reason === 'expired'
                    ? 'Confirmation link expired'
                    : 'Confirmation link not recognized'}
              </h1>
              <p className="text-sm text-ink-2 leading-relaxed">
                {saveFailed
                  ? 'We could not save your confirmation right now. Please refresh this page in a moment to try again.'
                  : !result.valid && result.reason === 'expired'
                    ? 'Double opt-in confirmation links expire after 48 hours. Enter your email in the footer on the home page to request a fresh confirmation email.'
                    : 'This link is missing or invalid, so no address was subscribed. You can sign up again from the footer on the home page.'}
              </p>
            </div>
          </>
        )}

        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#165144] dark:text-[#41B784] hover:underline underline-offset-4"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to ExportOps home</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
