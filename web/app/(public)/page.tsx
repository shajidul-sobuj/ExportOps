import Link from 'next/link';
import {
  ArrowRight,
  BellRing,
  Building2,
  Check,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Database,
  FileCheck2,
  Globe2,
  KeyRound,
  Landmark,
  Lock,
  MessageCircle,
  PlayCircle,
  Printer,
  Receipt,
  Rocket,
  Scale,
  ShieldCheck,
  Ship,
  Sparkles,
  Trash2,
  UploadCloud,
  Users,
} from 'lucide-react';
import Reveal from '@/components/public/Reveal';
import HeroSimulator from '@/components/public/HeroSimulator';
import ProductTour from '@/components/public/ProductTour';
import RuleCatalogueExplorer from '@/components/public/RuleCatalogueExplorer';
import FaqAccordion from '@/components/public/FaqAccordion';

const SUPPORTED_DOCS = [
  {
    name: 'Commercial Invoice',
    detail: 'Line items, totals & LC checks',
    icon: Receipt,
  },
  {
    name: 'Packing List',
    detail: 'Cartons, weights & PCS/DOZ sync',
    icon: ClipboardList,
  },
  {
    name: 'Letter of Credit (LC)',
    detail: 'Terms, ± tolerance & BondIQ',
    icon: Landmark,
  },
  {
    name: 'Bill of Lading (B/L)',
    detail: 'On-board date, ports & clean status',
    icon: Ship,
  },
  {
    name: 'Utilization Declaration (UD)',
    detail: 'BGMEA/BKMEA auto-sync to BondIQ',
    icon: Scale,
  },
];

const CAPABILITIES = [
  {
    title: 'English & বাংলা AI OCR + Highlights',
    detail:
      'Preserves printed Bengali Unicode and normalises Bengali digits (০১২৩৪৫৬৭৮৯) from PDFs or phone photos, with clickable highlight boxes in Review Studio.',
    icon: Globe2,
  },
  {
    title: 'WhatsApp & Bengali Daily Alerts',
    detail:
      'Automated 09:00 Asia/Dhaka deadline reminders (14, 7, 3, 1, 0 days) sent via Resend email (EN or বাংলা) and Meta WhatsApp Business Cloud API.',
    icon: MessageCircle,
  },
  {
    title: 'Printable Bank Submission Pack (PDF)',
    detail:
      'Generate a clean A4 pre-shipment compliance summary with linked LC balance, attached documents, R01–R28 audit status, and signature sign-off.',
    icon: Printer,
  },
  {
    title: 'Multi-Factory & C&F Workspace Switcher',
    detail:
      'Manage multiple sister-concern factories or buyer accounts under strict per-company Row-Level Security with role-based access (Owner, Admin, Member).',
    icon: Building2,
  },
  {
    title: 'Flexible BD & Global Billing',
    detail:
      'Self-serve SSLCommerz checkout (Card, bKash, Nagad) or instant A4 Proforma / Tax Invoices with BIN/VAT support for Bank Wire & bKash settlement.',
    icon: CreditCard,
  },
  {
    title: 'Private by Design + Full Data Control',
    detail:
      'Paid-tier AI processing only, signed 5-minute Storage URLs, immutable audit logs, 1-click JSON company archive export, and permanent owner delete.',
    icon: Lock,
  },
];

const PRICING_TEASER = [
  {
    name: 'Pilot',
    price: 'Free · 30 days',
    subtitle: 'Full access for evaluation',
    icon: Rocket,
    limits: ['20 shipments / month', '100 AI documents / month', '3 team seats', 'All 28 rules (R01–R28)'],
    highlight: false,
  },
  {
    name: 'Starter',
    price: 'See Pricing',
    subtitle: 'For growing export factories',
    icon: Sparkles,
    limits: ['100 shipments / month', '500 AI documents / month', '5 team seats', 'WhatsApp & Bengali alerts'],
    highlight: true,
  },
  {
    name: 'Growth',
    price: 'See Pricing',
    subtitle: 'High-volume RMG groups & C&F',
    icon: Building2,
    limits: ['500 shipments / month', '2,500 AI documents / month', '15 team seats', 'Multi-factory switcher & PDF pack'],
    highlight: false,
  },
];

const FAQS = [
  {
    q: 'Does ExportOps replace my bank or C&F agent?',
    a: 'No. ExportOps is an internal pre-shipment check for your commercial team so you catch discrepancies before documents reach the bank or C&F agent.',
  },
  {
    q: 'Does the AI make final compliance decisions?',
    a: 'No. AI only drafts extracted fields from your PDF or phone photo. Your team reviews and confirms every field against highlight boxes, and deterministic code rules (R01–R28) run the cross-checks.',
  },
  {
    q: 'Which export document types are supported?',
    a: 'Commercial Invoices, Packing Lists, Letters of Credit (LC), Bills of Lading (B/L), and BGMEA/BKMEA Utilization Declarations (UD) — as PDF, JPEG, PNG, or WebP up to 10 MB.',
  },
  {
    q: 'Can it read Bengali stamps, names, and numbers?',
    a: 'Yes. Tesseract (eng + ben) and Gemini preserve Bengali text in Unicode exactly as printed, show a বাংলা verification badge in Review Studio, and normalise Bengali numerals.',
  },
  {
    q: 'Is our company data private and isolated?',
    a: 'Yes. Every table and uploaded file is isolated per company with PostgreSQL Row-Level Security. Real customer documents are only processed on paid AI tiers, and owners can export or permanently delete all data anytime.',
  },
  {
    q: 'How do we upgrade and pay in Bangladesh?',
    a: 'Every workspace starts with a free 30-day Pilot. You can upgrade directly in Settings via SSLCommerz (Card / bKash / Nagad) or generate an instant A4 Proforma / Tax Invoice with your BIN/VAT number for Bank Wire or bKash settlement.',
  },
];

export default function LandingPage() {
  return (
    <div className="bg-canvas text-ink-1">
      {/* 1. Executive SaaS Hero */}
      <section className="border-b border-line bg-gradient-to-b from-surface-1 to-canvas">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-14 sm:pt-20 pb-16 sm:pb-20 space-y-12">
          <div className="max-w-3xl mx-auto text-center space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>Export Compliance Control Tower for Bangladesh RMG</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-bold font-display tracking-tight text-ink-1 leading-[1.08]">
              Catch export document errors before your shipment gets stuck.
            </h1>

            <p className="text-base sm:text-lg text-ink-2 max-w-2xl mx-auto leading-relaxed">
              ExportOps reads your invoices, packing lists, LCs, B/Ls, and UDs — in English and{' '}
              <span className="font-bengali font-medium text-ink-1">বাংলা</span> — checks them
              across 28 deterministic rules, and tracks your LC &amp; bond deadlines automatically.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-semibold text-sm px-6 py-3 transition-colors shadow-sm"
              >
                <span>Start your free 30-day pilot</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-lg border border-line-strong bg-surface-1 hover:bg-surface-2 text-ink-1 font-semibold text-sm px-6 py-3 transition-colors"
              >
                <PlayCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Try interactive demo</span>
              </Link>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-2 text-xs text-ink-3">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>No credit card required</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>5 export document types live</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Private per-company workspace</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>WhatsApp &amp; বাংলা alerts</span>
              </span>
            </div>
          </div>

          <Reveal>
            <HeroSimulator />
          </Reveal>
        </div>
      </section>

      {/* 2. All 5 Live Export Documents Strip */}
      <section className="border-b border-line bg-surface-1">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <span className="text-xs font-semibold uppercase tracking-wider text-ink-3">
              Supported Export Documents — AI OCR &amp; Deterministic Rules
            </span>
            <span className="text-xs text-ink-3 font-mono">
              PDF · JPEG · PNG · WebP · Phone Camera
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {SUPPORTED_DOCS.map((doc) => {
              const Icon = doc.icon;
              return (
                <div
                  key={doc.name}
                  className="rounded-xl border border-line bg-canvas p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                      Live
                    </span>
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-ink-1">{doc.name}</div>
                    <div className="text-xs text-ink-3 mt-0.5">{doc.detail}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Interactive Product Tour */}
      <section id="product-tour" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20 space-y-8">
        <Reveal>
          <div className="max-w-2xl space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Inside the Workspace
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold font-display text-ink-1 tracking-tight">
              One control tower from LC upload to bank presentation
            </h2>
            <p className="text-sm sm:text-base text-ink-2">
              Click through the four core views your commercial team uses daily — powered by the
              same Appendix B fixture available in the live demo account.
            </p>
          </div>
        </Reveal>
        <Reveal delayMs={60}>
          <ProductTour />
        </Reveal>
      </section>

      {/* 4. How It Works + 28-Rule Compliance Engine */}
      <section id="rules" className="border-y border-line bg-surface-1">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20 space-y-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                step: '01',
                title: 'Upload PDF or snap a photo',
                desc: 'Drop Commercial Invoices, Packing Lists, LCs, B/Ls, or BGMEA/BKMEA UDs — or shoot directly on a phone.',
                icon: UploadCloud,
              },
              {
                step: '02',
                title: 'Verify highlighted fields',
                desc: 'Split-pane Review Studio highlights where each value appeared on the page with বাংলা badges. Nothing is final until confirmed.',
                icon: FileCheck2,
              },
              {
                step: '03',
                title: 'Resolve & export Bank Pack',
                desc: '28 deterministic rules (R01–R28) flag exact mismatches side by side. Print an A4 Bank Submission Pack PDF when clean.',
                icon: ShieldCheck,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="rounded-xl border border-line bg-canvas p-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="text-xs font-mono font-semibold text-ink-3">STEP {item.step}</span>
                  </div>
                  <h3 className="text-base font-semibold text-ink-1">{item.title}</h3>
                  <p className="text-xs text-ink-2 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>

          <div className="space-y-6 pt-2">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                Zero-Hallucination Rule Engine
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold font-display text-ink-1 tracking-tight">
                28 deterministic compliance rules (R01–R28)
              </h2>
              <p className="text-sm text-ink-2">
                AI reads your documents, but pure auditable code runs every cross-check across LC
                terms, packing lists, bills of lading, and UDs.
              </p>
            </div>
            <RuleCatalogueExplorer />
          </div>
        </div>
      </section>

      {/* 5. Business-Ready Capabilities & Security */}
      <section id="capabilities" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20 space-y-10">
        <div className="max-w-2xl space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            Production Business Capabilities
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold font-display text-ink-1 tracking-tight">
            Built for real RMG commercial teams, factory groups &amp; C&amp;F workflows
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <div
                key={cap.title}
                className="rounded-xl border border-line bg-surface-1 p-6 space-y-3 hover:border-line-strong transition-colors"
              >
                <span className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </span>
                <h3 className="text-base font-semibold text-ink-1">{cap.title}</h3>
                <p className="text-xs text-ink-2 leading-relaxed">{cap.detail}</p>
              </div>
            );
          })}
        </div>

        {/* Honest Security Strip */}
        <div className="rounded-2xl border border-line bg-surface-1 p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { icon: Database, title: 'Row-Level Isolation', desc: 'PostgreSQL RLS isolates every company table & Storage folder.' },
            { icon: KeyRound, title: '5-Min Signed URLs', desc: 'Short-lived document links verified against your active session.' },
            { icon: BellRing, title: 'Immutable Audit Log', desc: 'Tracks every AI extraction, human edit, and discrepancy sign-off.' },
            { icon: Trash2, title: 'Full Export & Delete', desc: 'Owners export JSON archives or permanently wipe company data.' },
          ].map((sec) => {
            const Icon = sec.icon;
            return (
              <div key={sec.title} className="flex items-start gap-3">
                <span className="w-8 h-8 rounded-lg bg-surface-2 border border-line text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                  <Icon className="w-4 h-4" />
                </span>
                <div>
                  <div className="text-xs font-semibold text-ink-1">{sec.title}</div>
                  <p className="text-xs text-ink-3 mt-0.5 leading-relaxed">{sec.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 6. Pricing Teaser + FAQ + Final CTA */}
      <section className="border-t border-line bg-surface-1">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20 space-y-16">
          <div className="space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-xl space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  Simple Plans
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold font-display text-ink-1 tracking-tight">
                  Start free for 30 days. Upgrade when your team is ready.
                </h2>
              </div>
              <Link
                href="/pricing"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                <span>Compare full plans &amp; Enterprise</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {PRICING_TEASER.map((tier) => {
                const Icon = tier.icon;
                return (
                  <div
                    key={tier.name}
                    className={`rounded-2xl border p-6 flex flex-col justify-between gap-6 ${
                      tier.highlight
                        ? 'border-emerald-500/60 bg-canvas shadow-md ring-1 ring-emerald-500/20'
                        : 'border-line bg-canvas'
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-2 text-base font-bold text-ink-1">
                          <Icon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          <span>{tier.name}</span>
                        </span>
                        {tier.highlight && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                            Most Popular
                          </span>
                        )}
                      </div>
                      <div>
                        <div className="text-2xl font-bold font-mono text-ink-1">{tier.price}</div>
                        <div className="text-xs text-ink-3 mt-0.5">{tier.subtitle}</div>
                      </div>
                      <ul className="space-y-2 text-xs text-ink-2">
                        {tier.limits.map((lim) => (
                          <li key={lim} className="flex items-center gap-2">
                            <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <span>{lim}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <Link
                      href={tier.name === 'Pilot' ? '/signup' : '/pricing'}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold px-4 py-2.5 transition-colors ${
                        tier.highlight
                          ? 'bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950'
                          : 'border border-line-strong bg-surface-1 hover:bg-surface-2 text-ink-1'
                      }`}
                    >
                      <span>{tier.name === 'Pilot' ? 'Start free 30-day pilot' : 'View plan details'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>

          {/* FAQ */}
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="text-center space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                Frequently Asked Questions
              </p>
              <h2 className="text-2xl font-bold font-display text-ink-1">
                Honest answers before you upload your first LC
              </h2>
            </div>
            <FaqAccordion items={FAQS} />
          </div>

          {/* Clean Final CTA */}
          <div className="rounded-2xl border border-line-strong bg-canvas p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <h2 className="text-xl sm:text-2xl font-bold font-display text-ink-1">
                Ready to stop catching LC discrepancies at the bank counter?
              </h2>
              <p className="text-sm text-ink-2">
                Create your workspace in 2 minutes or explore the interactive demo sandbox with
                preloaded Appendix B shipments.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-semibold text-sm px-5 py-2.5 transition-colors shadow-sm"
              >
                <span>Start free 30-day pilot</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-lg border border-line-strong bg-surface-1 hover:bg-surface-2 text-ink-1 font-semibold text-sm px-5 py-2.5 transition-colors"
              >
                <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Open Demo Workspace</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
