import type { Metadata } from 'next';
import NewsletterUnsubscribeForm from '@/components/public/NewsletterUnsubscribeForm';
import { verifyNewsletterToken } from '@/lib/email/newsletter';

export const metadata: Metadata = {
  title: 'Unsubscribe from email updates',
  description: 'Unsubscribe from ExportOps monthly compliance guides and product update emails.',
  robots: { index: false, follow: false },
};

export default async function NewsletterUnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const verified = token ? verifyNewsletterToken(token, 'unsubscribe') : null;
  const validToken = Boolean(token && verified && verified.valid);

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-20">
      <div className="rounded-2xl border border-line bg-surface-1 p-6 sm:p-8 space-y-5">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold font-display text-ink-1">Unsubscribe</h1>
          <p className="text-sm text-ink-2 leading-relaxed">
            Stop receiving monthly ExportOps RMG compliance guides and product notes at any time.
          </p>
        </div>

        <NewsletterUnsubscribeForm
          token={validToken ? token : undefined}
          verifiedEmail={verified && verified.valid ? verified.email : undefined}
          tokenInvalid={Boolean(token && (!verified || !verified.valid))}
        />
      </div>
    </div>
  );
}
