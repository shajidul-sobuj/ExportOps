const ARTICLES = [
  {
    title: '1. How to upload and photograph shipping documents',
    body: 'Upload PDF, JPEG, PNG, or WebP files up to 10 MB and 10 pages. When taking a phone photo, place the page flat on a contrasting surface under even lighting, keep all four corners in frame, avoid heavy shadows, and hold the phone straight above the page.',
  },
  {
    title: '2. How to review and confirm extractions',
    body: 'Open any document marked "Needs review". Compare each extracted field against the page image on the left — focusing or hovering a field highlights where it was detected on the page. Fix any value, edit line-item or carton tables if needed, and press Confirm (or Ctrl+Enter). Nothing is used in checks until confirmed.',
  },
  {
    title: '3. Understanding discrepancies and severities',
    body: 'Error findings (red) flag bank-rejection risks such as amount over LC limit (R02/R03), expired LC (R04/R22), quantity mismatch (R13), or gross weight below net weight (R20). Warning findings (amber) highlight items that need attention such as tolerance usage, missing LC quote (R09), or PO differences (R14). You can acknowledge a finding with a short note or resolve it by uploading a corrected document.',
  },
  {
    title: '4. How LC balance is calculated',
    body: 'BondIQ sums the total_amount of all confirmed commercial invoices on shipments linked to an LC. Remaining balance equals LC amount minus used; Remaining including tolerance equals LC amount × (1 + tolerance_plus / 100) minus used.',
  },
  {
    title: '5. Tips for Bengali (বাংলা) documents',
    body: 'ExportOps reads mixed English and Bengali text using Tesseract (eng+ben) and Gemini. Bengali party names and notes are preserved verbatim in Unicode and marked with a বাংলা badge so you can verify them quickly. Bengali numerals (০১২৩৪৫৬৭৮৯) in numbers and IDs are automatically normalised to Latin digits.',
  },
  {
    title: '6. Plans, limits, and upgrading',
    body: 'The free 30-day Pilot includes 20 shipments, 100 documents, and 3 seats. Track monthly usage in Settings. To upgrade to Starter, Growth, or Enterprise, submit an upgrade request in Settings — our team responds within 1 business day with invoice and bank/bKash instructions.',
  },
];

export default function HelpPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-16 space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-ink-1">Help &amp; Guides</h1>
        <p className="text-sm text-ink-3">
          Everything your export documentation team needs to get started in under 10 minutes.
        </p>
      </div>

      <div className="space-y-4">
        {ARTICLES.map((article) => (
          <section
            key={article.title}
            className="rounded-2xl bg-surface-1 border border-line p-6 space-y-2"
          >
            <h2 className="text-base font-semibold text-ink-1">{article.title}</h2>
            <p className="text-sm text-ink-3 leading-relaxed">{article.body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
