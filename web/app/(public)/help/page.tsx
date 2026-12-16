import type { Metadata } from 'next';
import {
  BookOpen,
  Camera,
  CreditCard,
  Landmark,
  Languages,
  ScanSearch,
  ShieldAlert,
} from 'lucide-react';
import { RULE_IDS, RULE_RANGE } from '@/lib/discrepancies/rule-catalogue';
import { RULE_TITLES, ruleHelpKeys } from '@/lib/discrepancies/rule-help';
import { translate } from '@/lib/i18n/translations';

const ARTICLES = [
  {
    icon: Camera,
    title: '1. How to upload and photograph shipping documents',
    body: 'Upload PDF, JPEG, PNG, or WebP files up to 10 MB and 10 pages. When taking a phone photo, place the page flat on a contrasting surface under even lighting, keep all four corners in frame, avoid heavy shadows, and hold the phone straight above the page.',
  },
  {
    icon: ScanSearch,
    title: '2. How to review and confirm extractions',
    body: 'Open any document marked "Needs review". Compare each extracted field against the page image on the left — focusing or hovering a field highlights where it was detected on the page. Fix any value, edit line-item or carton tables if needed, and press Confirm (or Ctrl+Enter). Nothing is used in checks until confirmed.',
  },
  {
    icon: ShieldAlert,
    title: '3. Understanding discrepancies and severities (R01–R28)',
    body: 'Error findings (red) flag bank-rejection risks such as amount over LC limit (R02/R03), expired LC (R04/R22), quantity mismatch (R13), gross weight below net weight (R20), or late B/L on-board dates and carton mismatches (R24–R26). Warning findings (amber) highlight items needing attention such as missing LC quote (R09), PO differences (R14), unclean B/L (R27), or expiring UDs (R28).',
  },
  {
    icon: Landmark,
    title: '4. How LC balance is calculated',
    body: 'BondIQ sums the total_amount of all confirmed commercial invoices on shipments linked to an LC. Remaining balance equals LC amount minus used; Remaining including tolerance equals LC amount × (1 + tolerance_plus / 100) minus used.',
  },
  {
    icon: Languages,
    title: '5. Tips for Bengali (বাংলা) documents',
    body: 'ExportOps reads mixed English and Bengali text using Tesseract (eng+ben) and Gemini. Bengali party names and notes are preserved verbatim in Unicode and marked with a বাংলা badge so you can verify them quickly. Bengali numerals (০১২৩৪৫৬৭৮৯) in numbers and IDs are automatically normalised to Latin digits.',
  },
  {
    icon: CreditCard,
    title: '6. Plans, alerts, and upgrading',
    body: 'The free 30-day Pilot includes 20 shipments, 100 documents, and 3 seats. Configure English or বাংলা email digests and WhatsApp Business alerts in Settings. Upgrade anytime via SSLCommerz or generate an instant A4 Proforma / Tax Invoice for bank transfer or bKash.',
  },
];

export const metadata: Metadata = {
  title: 'Help',
  description: 'How to upload documents, review OCR results, resolve discrepancies and print the Bank Pack in ExportOps.',
  alternates: { canonical: '/help' },
};

export default function HelpPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-16 space-y-10">
      <div className="flex items-start gap-4">
        <span className="w-12 h-12 rounded-2xl bg-surface-2 flex items-center justify-center text-ink-2 shrink-0 mt-0.5">
          <BookOpen className="w-6 h-6" />
        </span>
        <div className="space-y-1.5">
          <h1 className="text-3xl font-bold font-display text-ink-1">Help &amp; Guides</h1>
          <p className="text-sm text-ink-3">
            Everything your export documentation team needs to get started in under 10 minutes.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {ARTICLES.map((article) => {
          const Icon = article.icon;
          return (
            <section
              key={article.title}
              className="rounded-2xl bg-surface-1 border border-line hover:border-line-strong p-6 space-y-3 transition-colors"
            >
              <span className="w-9 h-9 rounded-xl bg-surface-2 flex items-center justify-center text-ink-2">
                <Icon className="w-4 h-4" />
              </span>
              <h2 className="text-base font-semibold text-ink-1">{article.title}</h2>
              <p className="text-sm text-ink-3 leading-relaxed">{article.body}</p>
            </section>
          );
        })}
      </div>

      <section id="rules" aria-labelledby="rules-heading" className="space-y-4 scroll-mt-24">
        <div className="space-y-1">
          <h2 id="rules-heading" className="text-xl font-bold font-display text-ink-1">
            The {RULE_IDS.length} checks ({RULE_RANGE})
          </h2>
          <p className="text-sm text-ink-3">
            Every finding names one of these rules. Each entry says why banks care and what to do about it.
          </p>
        </div>
        <ol className="divide-y divide-line rounded-2xl border border-line bg-surface-1">
          {RULE_IDS.map((id) => {
            const help = ruleHelpKeys(id);
            return (
              <li
                key={id}
                id={id}
                className="group scroll-mt-24 border-l-4 border-l-transparent p-4 sm:p-5 first:rounded-t-2xl last:rounded-b-2xl target:border-l-brand target:bg-brand-soft/30"
              >
                <h3 className="flex items-baseline gap-2 font-sans text-sm font-semibold tracking-normal text-ink-1">
                  <span>
                    <span className="font-mono tabular-nums text-brand">{id}</span> · {RULE_TITLES[id]}
                  </span>
                  <a
                    href={`#${id}`}
                    aria-label={`Link to ${id}`}
                    title={`Link to ${id}`}
                    className="inline-flex h-6 min-w-6 items-center justify-center rounded-md px-1 font-mono text-xs text-ink-3 opacity-60 transition-opacity hover:text-ink-1 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 group-hover:opacity-100 group-target:opacity-100"
                  >
                    #
                  </a>
                </h3>
                {help && (
                  <dl className="mt-1.5 grid gap-1.5 text-sm sm:grid-cols-2 sm:gap-4">
                    <div>
                      <dt className="sr-only">Why banks care</dt>
                      <dd className="text-ink-2 leading-relaxed">{translate('en', help.why)}</dd>
                    </div>
                    <div>
                      <dt className="sr-only">What to do</dt>
                      <dd className="text-ink-1 leading-relaxed">{translate('en', help.fix)}</dd>
                    </div>
                  </dl>
                )}
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
