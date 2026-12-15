import type { Metadata } from 'next';
import { FileText } from 'lucide-react';
import { siteValue } from '@/lib/site-config';

export const metadata: Metadata = {
  title: 'Terms',
  description: 'Terms of service for the ExportOps pre-shipment document control platform.',
  alternates: { canonical: '/terms' },
};

export default function TermsPage() {
  return (
    <article className="max-w-3xl mx-auto px-4 sm:px-6 py-16 space-y-8 text-sm text-ink-2 leading-relaxed">
      <div className="flex items-start gap-4">
        <span className="w-11 h-11 rounded-2xl bg-surface-2 flex items-center justify-center text-ink-2 shrink-0 mt-0.5">
          <FileText className="w-5 h-5" />
        </span>
        <div className="space-y-2">
          <h1 className="text-3xl font-bold font-display text-ink-1">Terms of Service</h1>
          <p className="text-xs text-warn font-mono">
            [FILL: Legal / trading name, registered address, support email, and legal reviewer sign-off before launch]
          </p>
        </div>
      </div>

      <div className="rounded-xl bg-surface-1 border border-line p-5 sm:p-6 sm:p-8 space-y-6">
        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-ink-1">1. Service Operator &amp; Scope</h2>
          <p>
            ExportOps is operated by <strong>{siteValue('legalName')}</strong>, located at{' '}
            <strong>{siteValue('registeredAddress')}</strong> (contact: <strong>{siteValue('supportEmail')}</strong>).
            ExportOps provides document extraction, cross-document discrepancy checks, and LC/bond
            deadline tracking for export documentation teams.
          </p>
        </section>

        <section className="space-y-2 pt-4 border-t border-line">
          <h2 className="text-lg font-semibold text-ink-1">2. No Legal, Customs, or Banking Advice</h2>
          <p>
            ExportOps flags possible discrepancies; you remain responsible for reviewing, confirming,
            and verifying all documents submitted to banks, buyers, customs authorities, and shipping
            lines. AI-extracted fields are suggestions until confirmed by an authorized member of your
            company.
          </p>
        </section>

        <section className="space-y-2 pt-4 border-t border-line">
          <h2 className="text-lg font-semibold text-ink-1">3. Acceptable Use</h2>
          <p>
            You may upload only legitimate trade documents that you have the right to process. Do not
            attempt to bypass tenant isolation, upload malicious executables, or exceed reasonable API
            rate limits.
          </p>
        </section>

        <section className="space-y-2 pt-4 border-t border-line">
          <h2 className="text-lg font-semibold text-ink-1">4. Pilot, Plans &amp; Manual Billing</h2>
          <p>
            New companies receive a free 30-day Pilot subject to monthly shipment, document, and seat
            limits. When the Pilot expires, your workspace switches to read-only mode so you can still
            view and export your data. Paid plans are billed via manual invoice (bank transfer or
            bKash).
          </p>
        </section>

        <section className="space-y-2 pt-4 border-t border-line">
          <h2 className="text-lg font-semibold text-ink-1">5. Limitation of Liability &amp; Termination</h2>
          <p>
            To the maximum extent permitted by applicable law, ExportOps is provided &ldquo;as is&rdquo;
            without warranty of uninterrupted operation, and liability is limited to subscription fees
            paid during the preceding 3 months. Company owners may delete all company data and close
            their workspace at any time from Settings.
          </p>
        </section>
      </div>
    </article>
  );
}
