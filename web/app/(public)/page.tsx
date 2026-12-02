import Link from 'next/link';
import {
  BellRing,
  CheckCircle2,
  FileSearch,
  Lock,
  PlayCircle,
  Scale,
  ShieldCheck,
  Smartphone,
  Users,
} from 'lucide-react';

const FAQS = [
  {
    q: 'Does it replace my bank or C&F agent?',
    a: 'No. ExportOps catches mismatches early inside your export team so you submit cleaner documents to your bank and C&F agent.',
  },
  {
    q: 'Does the AI make decisions?',
    a: 'No. The AI reads documents and suggests structured values. Your team reviews and confirms every document, and deterministic rules perform all cross-document checks.',
  },
  {
    q: 'What file types work?',
    a: 'PDF, JPEG, PNG, and WebP up to 10 MB and 10 pages per document — including scans and phone photos.',
  },
  {
    q: 'Is my data safe and who can see it?',
    a: 'Every company has a private workspace isolated at the database and storage level. Real customer documents are only processed on a paid, no-training API tier, and owners can delete all company data at any time.',
  },
  {
    q: 'Can it read Bengali?',
    a: 'Yes. Bengali script on party names, stamps, and notes is read and preserved in Unicode, with Bengali badges flagging fields for quick human verification.',
  },
  {
    q: 'What happens after the free pilot?',
    a: 'After 30 days your workspace switches to read-only so your data remains safe and exportable until you request an upgrade.',
  },
  {
    q: 'How do I pay?',
    a: 'Manual invoice via bank transfer or bKash for v1. Self-serve online payment gateway integration is planned after v1.',
  },
];

export default function LandingPage() {
  return (
    <div className="divide-y divide-line">
      {/* Hero */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-20 sm:py-28 text-center space-y-6">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-xs font-medium text-emerald-300">
          <span>Built for Bangladeshi RMG exporters &middot; English &amp; বাংলা</span>
        </div>

        <h1 className="max-w-3xl mx-auto text-3xl sm:text-5xl font-extrabold tracking-tight text-ink-1">
          Catch export document errors before your shipment gets stuck.
        </h1>

        <p className="max-w-2xl mx-auto text-base sm:text-lg text-ink-3">
          ExportOps reads your invoices, packing lists and LCs — in English and Bengali — checks
          them against each other, and tracks your LC and bond deadlines.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/signup"
            className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm px-6 py-3 transition-colors"
          >
            Start your free 30-day pilot
          </Link>
          <Link
            href="/help"
            className="inline-flex items-center gap-2 rounded-xl border border-line-strong bg-surface-1 hover:bg-surface-2 text-ink-1 font-medium text-sm px-6 py-3 transition-colors"
          >
            <PlayCircle className="w-4 h-4 text-emerald-400" />
            <span>Watch the 2-minute demo</span>
          </Link>
        </div>
      </section>

      {/* The Problem */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 space-y-8">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold text-ink-1">Why shipments get delayed</h2>
          <p className="mt-2 text-sm text-ink-3">
            Managing LCs, commercial invoices, packing lists, and UDs in spreadsheets and WhatsApp
            creates three costly blind spots.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              title: 'Document errors found too late',
              body: 'A mismatch in quantity, amount, party name, or port is often discovered only at the bank or port, when fixing it delays payment or forces air-freight.',
            },
            {
              title: 'Deadlines tracked by hand',
              body: 'LC expiry, latest shipment date, presentation periods, and UD/bond validity live across folders and personal reminders.',
            },
            {
              title: 'Balances tracked in spreadsheets',
              body: 'Knowing how much of an LC (including tolerance) or UD entitlement remains after partial shipments takes manual reconciliation.',
            },
          ].map((p) => (
            <div key={p.title} className="rounded-2xl bg-surface-1 border border-line p-6 space-y-2">
              <h3 className="text-base font-semibold text-ink-1">{p.title}</h3>
              <p className="text-sm text-ink-3">{p.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 space-y-8">
        <h2 className="text-2xl font-bold text-ink-1">How ExportOps works</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              step: '1. Upload',
              body: 'Upload your LC, commercial invoice, and packing list as PDFs, scans, or phone photos — in English or Bengali.',
            },
            {
              step: '2. Review & Confirm',
              body: 'Check AI-extracted values side by side against the original page with field highlights. Nothing is final until your team confirms.',
            },
            {
              step: '3. Ship with confidence',
              body: 'Deterministic rules (R01–R23) immediately compare every field against the LC and packing list, while BondIQ tracks remaining balances and deadlines.',
            },
          ].map((s) => (
            <div key={s.step} className="rounded-2xl bg-surface-1 border border-line-strong p-6 space-y-2">
              <div className="text-sm font-mono font-bold text-emerald-400">{s.step}</div>
              <p className="text-sm text-ink-2">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 space-y-8">
        <h2 className="text-2xl font-bold text-ink-1">Built for garment export workflows</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[
            {
              icon: FileSearch,
              title: 'ExportDesk AI reading',
              body: 'Reads commercial invoices, packing lists, and LCs with OCR + Gemini, preserving Bengali Unicode text and highlighting matched fields on the page.',
            },
            {
              icon: ShieldCheck,
              title: 'Deterministic discrepancy rules',
              body: 'The AI reads; 23 transparent rules judge. Compare amounts, tolerance, cumulative LC use, quantities, dates, ports, POs, and line arithmetic side by side.',
            },
            {
              icon: Scale,
              title: 'BondIQ LC & UD tracker',
              body: 'Live remaining LC balance (with tolerance) from confirmed invoices, plus a bond/UD register with utilization history and audited balance overrides.',
            },
            {
              icon: BellRing,
              title: 'Control tower & deadline alerts',
              body: 'One dashboard answering what is at risk this week, backed by daily Asia/Dhaka email digests ahead of LC expiry, latest shipment, and bond deadlines.',
            },
            {
              icon: Smartphone,
              title: 'Bengali & phone-photo ready',
              body: 'Capture paperwork straight from your phone camera. Mixed English and বাংলা text renders cleanly with verification badges.',
            },
            {
              icon: Users,
              title: 'Team roles & full audit trail',
              body: 'Owner, admin, and member roles with email invitations, plus a tamper-resistant audit log of every confirmation and edit.',
            },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="rounded-2xl bg-surface-1 border border-line p-6 space-y-2.5">
                <Icon className="w-5 h-5 text-emerald-400" />
                <h3 className="text-base font-semibold text-ink-1">{f.title}</h3>
                <p className="text-sm text-ink-3">{f.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Privacy & Security */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
        <div className="rounded-2xl bg-surface-1 border border-line-strong p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-400">
              <Lock className="w-4 h-4" />
              <span>Privacy &amp; tenant isolation</span>
            </div>
            <h2 className="text-xl font-bold text-ink-1">
              Your buyers, pricing, and bank details stay private.
            </h2>
            <ul className="space-y-1 text-sm text-ink-3">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Private per-company workspace enforced by database row-level security and private storage.</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Encrypted in transit over HTTPS with 5-minute signed document links.</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Owners can permanently delete all company documents and records at any time.</span>
              </li>
            </ul>
          </div>
          <Link
            href="/pricing"
            className="shrink-0 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm px-5 py-3"
          >
            View plans &amp; pricing
          </Link>
        </div>
      </section>

      {/* FAQ */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 py-16 space-y-8">
        <h2 className="text-2xl font-bold text-ink-1 text-center">Frequently asked questions</h2>
        <div className="space-y-4">
          {FAQS.map((item) => (
            <div key={item.q} className="rounded-xl bg-surface-1 border border-line p-5 space-y-1.5">
              <h3 className="text-sm font-semibold text-ink-1">{item.q}</h3>
              <p className="text-sm text-ink-3">{item.a}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
