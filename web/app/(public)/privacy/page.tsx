import type { Metadata } from 'next';
import { ShieldCheck } from 'lucide-react';
import { siteValue, SITE_CONFIG } from '@/lib/site-config';

export const metadata: Metadata = {
  title: 'Privacy',
  description: 'How ExportOps stores and processes your export documents and account data.',
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
  return (
    <article className="max-w-3xl mx-auto px-4 sm:px-6 py-16 space-y-8 text-sm text-ink-2 leading-relaxed">
      <div className="flex items-start gap-4">
        <span className="w-11 h-11 rounded-2xl bg-surface-2 flex items-center justify-center text-ink-2 shrink-0 mt-0.5">
          <ShieldCheck className="w-5 h-5" />
        </span>
        <div className="space-y-2">
          <h1 className="text-3xl font-bold font-display text-ink-1">Privacy Policy</h1>
          <p className="text-xs text-warn font-mono">
            [FILL: Legal / trading name, registered address, support email, and confirmation of Google paid-tier no-training terms before launch]
          </p>
        </div>
      </div>

      <div className="rounded-xl bg-surface-1 border border-line p-5 sm:p-6 sm:p-8 space-y-6">
        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-ink-1">1. Data We Collect</h2>
          <p>
            We collect account details (name, email, phone), company workspace details, uploaded
            shipping documents (PDFs and images), structured fields extracted and confirmed by your
            team, and operational audit/usage logs.
          </p>
        </section>

        <section className="space-y-2 pt-4 border-t border-line">
          <h2 className="text-lg font-semibold text-ink-1">
            2. Why We Process Data &amp; Sub-processors
          </h2>
          <p>
            We process your documents strictly to extract structured fields, run cross-document
            discrepancy rules, calculate LC/bond balances, and send deadline alerts. Sub-processors
            used to deliver the service:
          </p>
          <ul className="list-disc list-inside space-y-1.5 text-ink-3">
            <li>
              Supabase (authentication, PostgreSQL database with row-level security, private storage)
            </li>
            <li>
              Google Gemini API (document reading — paid API tier whose terms state customer data is
              not used to train models for real customer files)
            </li>
            <li>Vercel (web application hosting and daily scheduled alert triggers)</li>
            <li>
              {SITE_CONFIG.hosting.worker}
            </li>
            <li>Resend (transactional invitations and deadline alert emails)</li>
            <li>
              Sentry (error monitoring — configured to exclude document contents and extracted values)
            </li>
          </ul>
        </section>

        <section className="space-y-2 pt-4 border-t border-line">
          <h2 className="text-lg font-semibold text-ink-1">
            3. Isolation, Security &amp; Retention
          </h2>
          <p>
            Each company&apos;s data is isolated via PostgreSQL row-level security and private storage
            buckets with 5-minute signed URLs. Data is encrypted in transit over HTTPS and retained
            until you delete documents or delete your company workspace.
          </p>
        </section>

        <section className="space-y-2 pt-4 border-t border-line">
          <h2 className="text-lg font-semibold text-ink-1">4. Deleting Your Data</h2>
          <p>
            Company owners can permanently delete all uploaded files and database records at any time
            from <strong className="text-ink-1">Settings → Data &amp; Privacy → Delete all company data</strong>. For privacy
            requests, contact <strong className="text-ink-1">{siteValue('supportEmail')}</strong>.
          </p>
        </section>
      </div>
    </article>
  );
}
