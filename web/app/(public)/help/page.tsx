import {
  BookOpen,
  Camera,
  CreditCard,
  Landmark,
  Languages,
  ScanSearch,
  ShieldAlert,
} from 'lucide-react';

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
    title: '3. Understanding discrepancies and severities',
    body: 'Error findings (red) flag bank-rejection risks such as amount over LC limit (R02/R03), expired LC (R04/R22), quantity mismatch (R13), or gross weight below net weight (R20). Warning findings (amber) highlight items that need attention such as tolerance usage, missing LC quote (R09), or PO differences (R14). You can acknowledge a finding with a short note or resolve it by uploading a corrected document.',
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
    title: '6. Plans, limits, and upgrading',
    body: 'The free 30-day Pilot includes 20 shipments, 100 documents, and 3 seats. Track monthly usage in Settings. To upgrade to Starter, Growth, or Enterprise, submit an upgrade request in Settings — our team responds within 1 business day with invoice and bank/bKash instructions.',
  },
];

export default function HelpPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-16 space-y-10">
      <div className="flex items-start gap-4">
        <span className="w-12 h-12 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0 mt-0.5">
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
              <span className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400">
                <Icon className="w-4 h-4" />
              </span>
              <h2 className="text-base font-semibold text-ink-1">{article.title}</h2>
              <p className="text-sm text-ink-3 leading-relaxed">{article.body}</p>
            </section>
          );
        })}
      </div>
    </div>
  );
}
