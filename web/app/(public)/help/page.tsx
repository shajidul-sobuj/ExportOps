import type { Metadata } from 'next';
import Link from 'next/link';
import { RULE_IDS, RULE_RANGE } from '@/lib/discrepancies/rule-catalogue';
import { RULE_TITLES, ruleHelpKeys } from '@/lib/discrepancies/rule-help';
import { translate } from '@/lib/i18n/translations';
import { siteValue } from '@/lib/site-config';

const ARTICLES = [
  {
    id: 'upload',
    nav: 'Upload',
    title: 'Upload and photograph shipping documents',
    body: 'Upload PDF, JPEG, PNG or WebP files up to 10 MB and 10 pages. For a phone photo, lay the page flat on a contrasting surface in even light, keep all four corners in frame, avoid heavy shadows and hold the phone straight above the page.',
  },
  {
    id: 'review',
    nav: 'Review',
    title: 'Review and confirm extractions',
    body: 'Open any document marked "Needs review". Compare each field with the page image on the left; focusing or hovering a field highlights where it was read. Fix any value, edit line-item or carton tables if needed, then press Confirm (or Ctrl+Enter). Nothing is used in checks until you confirm it.',
  },
  {
    id: 'discrepancies',
    nav: 'Discrepancies',
    title: 'Discrepancies and severities',
    body: 'Errors (red) are bank-rejection risks: amount over the LC limit (R02/R03), expired LC (R04/R22), quantity mismatch (R13), gross weight below net (R20), late B/L on-board dates and carton mismatches (R24–R26). Warnings (amber) need attention: missing LC quote (R09), PO differences (R14), unclean B/L (R27) or expiring UDs (R28).',
  },
  {
    id: 'lc-balance',
    nav: 'LC balance',
    title: 'How LC balance is calculated',
    body: 'BondIQ, the LC and bond ledger, adds up every confirmed commercial invoice on shipments linked to an LC. Remaining balance = LC amount − used. With tolerance = LC amount × (1 + tolerance %) − used.',
  },
  {
    id: 'bangla',
    nav: 'বাংলা',
    title: 'Tips for Bengali (বাংলা) documents',
    body: 'ExportOps reads mixed English and Bengali text. Bengali party names and notes are kept exactly as printed and marked with a বাংলা badge so you can check them quickly. Bengali numerals (০১২৩৪৫৬৭৮৯) in amounts and IDs are converted to Latin digits for the rules.',
  },
  {
    id: 'plans',
    nav: 'Plans',
    title: 'Plans, alerts and upgrading',
    body: 'The free 30-day Pilot includes 20 shipments, 100 documents and 3 seats. Set English or বাংলা email digests and WhatsApp Business alerts in Settings. Upgrade any time with SSLCommerz, or download an A4 proforma / tax invoice to pay by bank transfer or bKash.',
  },
];

const KICKER = 'font-mono text-xs tracking-[2px] text-sage uppercase';
const ACCENT = 'font-serif-accent italic font-normal text-brand tracking-[-0.5px]';

/** Wrap every Bengali run so it gets the Bengali font. */
function withBangla(text: string) {
  return text.split(/([\u0980-\u09FF]+(?:[\s,()]*[\u0980-\u09FF]+)*)/).map((part, i) =>
    /[\u0980-\u09FF]/.test(part) ? (
      <span key={i} lang="bn" className="font-bengali leading-relaxed text-sage">
        {part}
      </span>
    ) : (
      part
    ),
  );
}

export const metadata: Metadata = {
  title: 'Help',
  description: 'How to upload documents, review OCR results, resolve discrepancies and print the Bank Pack in ExportOps.',
  alternates: { canonical: '/help' },
};

export default function HelpPage() {
  const supportEmail = siteValue('supportEmail');
  return (
    <div className="max-w-[1200px] mx-auto px-5 sm:px-10 pt-14 sm:pt-[72px] pb-20 sm:pb-24">
      {/* Header */}
      <header className="max-w-[760px] space-y-5">
        <div className={KICKER}>Help centre</div>
        <h1 className="font-grotesk font-bold text-[clamp(40px,6vw,64px)] leading-[1.02] tracking-[-1.5px] text-ink-1">
          Help &amp; Guides
          <br />
          <span className={`${ACCENT} text-[1.08em]`}>for export teams.</span>
        </h1>
        <p className="text-base sm:text-lg leading-[1.65] text-ink-2 max-w-[620px]">
          Upload, review, fix and send. Short guides for the documentation desk, plus what each of the{' '}
          <span className="tabular-nums">{RULE_IDS.length}</span> rules checks and how to clear it.
        </p>
        <nav aria-label="Guides" className="flex flex-wrap gap-2 pt-1">
          {ARTICLES.map((a) => (
            <a
              key={a.id}
              href={`#${a.id}`}
              className="rounded-full border border-line px-3.5 py-1.5 text-sm text-ink-2 transition-colors hover:border-line-strong hover:text-ink-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              {withBangla(a.nav)}
            </a>
          ))}
          <a
            href="#rules"
            className="rounded-full border border-[#2C5A45] bg-brand-soft px-3.5 py-1.5 text-sm text-sage transition-colors hover:text-ink-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            All <span className="tabular-nums">{RULE_IDS.length}</span> rules
          </a>
        </nav>
      </header>

      {/* Guides */}
      <div className="mt-14 sm:mt-16 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
        {ARTICLES.map((article, i) => (
          <section
            key={article.id}
            id={article.id}
            aria-labelledby={`${article.id}-heading`}
            className="scroll-mt-24 rounded-[24px] border border-line bg-surface-1 p-6 sm:p-8 flex flex-col gap-3 landing-card-shadow"
          >
            <span className="font-mono text-[28px] leading-none tabular-nums text-brand">
              {String(i + 1).padStart(2, '0')}
            </span>
            <h2 id={`${article.id}-heading`} className="font-grotesk font-bold text-xl tracking-[-0.4px] text-ink-1">
              {withBangla(article.title)}
            </h2>
            <p className="text-[15px] leading-[1.7] text-ink-2">{withBangla(article.body)}</p>
          </section>
        ))}
      </div>

      {/* Rule catalogue */}
      <section id="rules" aria-labelledby="rules-heading" className="mt-20 sm:mt-24 space-y-8 scroll-mt-24">
        <div className="max-w-[760px] space-y-4">
          <div className={KICKER}>Rule catalogue · {RULE_RANGE}</div>
          <h2
            id="rules-heading"
            className="font-grotesk font-bold text-[clamp(30px,4vw,44px)] leading-[1.08] tracking-[-1px] text-ink-1"
          >
            The <span className="tabular-nums">{RULE_IDS.length}</span> checks,{' '}
            <span className={ACCENT}>and how to clear them.</span>
          </h2>
          <p className="text-base leading-[1.65] text-ink-2">
            Every finding names one of these rules. Each entry says why banks care and what to do about it.
          </p>
        </div>
        <ol className="divide-y divide-line rounded-[24px] border border-line bg-surface-1 overflow-hidden">
          {RULE_IDS.map((id) => {
            const help = ruleHelpKeys(id);
            return (
              <li
                key={id}
                id={id}
                className="group scroll-mt-24 border-l-4 border-l-transparent px-5 py-5 sm:px-7 target:border-l-brand target:bg-brand-soft/30"
              >
                <h3 className="flex items-baseline gap-2 font-sans text-[15px] font-semibold tracking-normal text-ink-1">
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
                  <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2 sm:gap-8">
                    <div className="space-y-1">
                      <dt className="font-mono text-[11px] tracking-[1.5px] uppercase text-ink-3">Why banks care</dt>
                      <dd className="text-ink-2 leading-relaxed">{translate('en', help.why)}</dd>
                    </div>
                    <div className="space-y-1">
                      <dt className="font-mono text-[11px] tracking-[1.5px] uppercase text-ink-3">What to do</dt>
                      <dd className="text-ink-1 leading-relaxed">{translate('en', help.fix)}</dd>
                    </div>
                  </dl>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      {/* Still stuck */}
      <section className="mt-20 sm:mt-24 rounded-[24px] border border-line-strong bg-surface-1 px-[clamp(20px,5vw,56px)] py-[clamp(32px,5vw,56px)] flex flex-col md:flex-row md:items-center md:justify-between gap-6 landing-card-shadow">
        <div className="space-y-2">
          <h2 className="font-grotesk font-bold text-[clamp(26px,3vw,34px)] leading-[1.1] tracking-[-0.8px] text-ink-1">
            Still stuck? <span className={ACCENT}>Talk to us.</span>
          </h2>
          <p className="text-[15px] text-ink-2">We reply on working days, in English or {withBangla('বাংলা')}.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {supportEmail && (
            <a
              href={`mailto:${supportEmail}`}
              className="landing-btn inline-flex h-12 items-center rounded-xl border border-line-strong px-5 text-[15px] font-semibold text-ink-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              Email support
            </a>
          )}
          <Link
            href="/signup"
            className="landing-btn landing-btn-primary inline-flex h-12 items-center rounded-xl bg-brand text-brand-fg px-5 text-[15px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            Start 30-day free pilot
          </Link>
        </div>
      </section>
    </div>
  );
}
