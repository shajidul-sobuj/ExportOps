import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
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
  Users,
} from 'lucide-react';
import Reveal from '@/components/public/Reveal';
import HeroSimulator from '@/components/public/HeroSimulator';
import ProductTour from '@/components/public/ProductTour';
import RuleCatalogueExplorer from '@/components/public/RuleCatalogueExplorer';
import FaqAccordion from '@/components/public/FaqAccordion';
import ExportRouteMap from '@/components/workspace/ExportRouteMap';
import VesselTelemetryView, {
  type VesselTelemetryShipment,
} from '@/components/workspace/VesselTelemetryView';

const SAMPLE_TELEMETRY_SHIPMENTS: VesselTelemetryShipment[] = [
  {
    id: 'preview-ship-002',
    reference: 'SAMPLE-SHIP-002',
    buyer_name: 'Northwind Retail GmbH',
    status: 'in_progress',
    port_of_loading: 'Chattogram, Bangladesh',
    port_of_discharge: 'Hamburg, Germany',
    planned_ship_date: '2026-12-13',
    lc_number: 'LC-2026-0457',
    docs_confirmed: 2,
    docs_total: 3,
    open_errors: 2,
    open_warnings: 1,
  },
  {
    id: 'preview-ship-001',
    reference: 'SAMPLE-SHIP-001',
    buyer_name: 'Nordic Apparel AB',
    status: 'ready_to_ship',
    port_of_loading: 'Chattogram, Bangladesh',
    port_of_discharge: 'Rotterdam, Netherlands',
    planned_ship_date: '2026-12-18',
    lc_number: 'LC-2026-0412',
    docs_confirmed: 4,
    docs_total: 4,
    open_errors: 0,
    open_warnings: 0,
  },
  {
    id: 'preview-ship-003',
    reference: 'SAMPLE-SHIP-003',
    buyer_name: 'Thames Knitwear UK',
    status: 'in_progress',
    port_of_loading: 'Mongla, Bangladesh',
    port_of_discharge: 'London / Felixstowe, UK',
    planned_ship_date: '2026-12-21',
    lc_number: 'LC-2026-0489',
    docs_confirmed: 2,
    docs_total: 4,
    open_errors: 0,
    open_warnings: 1,
  },
];

const SUPPORTED_DOCS = [
  { name: 'Commercial Invoice', detail: 'Line items, totals & LC math', icon: Receipt },
  { name: 'Packing List', detail: 'Cartons, weights & PCS/DOZ', icon: ClipboardList },
  { name: 'Letter of Credit (LC)', detail: 'Terms, ± tolerance & BondIQ', icon: Landmark },
  { name: 'Bill of Lading (B/L)', detail: 'On-board date, ports & clean', icon: Ship },
  { name: 'Utilization Declaration', detail: 'BGMEA/BKMEA auto-sync', icon: Scale },
];

const CAPABILITIES = [
  {
    title: 'English & বাংলা AI OCR + Highlights',
    detail:
      'Preserves printed Bengali Unicode and normalises Bengali digits (০১২৩৪৫৬৭৮৯) from PDFs or phone photos, with clickable highlight boxes.',
    icon: Globe2,
  },
  {
    title: 'WhatsApp & বাংলা Daily Alerts',
    detail:
      'Automated 09:00 Asia/Dhaka deadline reminders (14, 7, 3, 1, 0 days) via Resend email (EN or বাংলা) and Meta WhatsApp Cloud API.',
    icon: MessageCircle,
  },
  {
    title: 'Printable Bank Submission Pack (PDF)',
    detail:
      'Generate a clean A4 pre-shipment compliance summary with linked LC balance, attached documents, R01–R28 status, and sign-off.',
    icon: Printer,
  },
  {
    title: 'Multi-Factory & C&F Switcher',
    detail:
      'Manage multiple sister-concern factories or buyer workspaces under strict per-company Row-Level Security and role-based access.',
    icon: Building2,
  },
  {
    title: 'Flexible BD & Global Billing',
    detail:
      'Self-serve SSLCommerz checkout (Card, bKash, Nagad) or instant A4 Proforma / Tax Invoices with BIN/VAT for Bank Wire & bKash.',
    icon: CreditCard,
  },
  {
    title: 'Private by Design + Full Control',
    detail:
      'Paid-tier AI processing only, 5-minute signed Storage URLs, immutable audit logs, JSON archive export, and permanent owner delete.',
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
    limits: ['100 shipments / month', '500 AI documents / month', '5 team seats', 'WhatsApp & বাংলা alerts'],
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
      {/* 1. Waypoint-Inspired Cinematic Maritime Hero */}
      <section className="relative overflow-hidden bg-surface-1 border-b border-line">
        {/* Background container ship visual anchored at bottom with smooth top sky blend */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-[56%] sm:h-[62%] pointer-events-none"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/hero-vessel.jpg"
            alt=""
            className="w-full h-full object-cover object-center opacity-95 dark:opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-surface-1 via-surface-1/55 to-black/35 dark:from-surface-1 dark:via-surface-1/70 dark:to-black/70" />
        </div>

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 pt-12 sm:pt-16 pb-8 sm:pb-12">
          <div className="max-w-3xl mx-auto text-center space-y-5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-surface-1/90 border border-line shadow-sm text-xs font-medium text-ink-2">
              <span className="w-2 h-2 rounded-full bg-[#41B784]" />
              <span>
                <strong className="text-[#165144] dark:text-[#41B784]">28 deterministic rules</strong>{' '}
                · English &amp; <span className="font-bengali">বাংলা</span> export compliance
              </span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[58px] font-bold font-display tracking-tight text-ink-1 leading-[1.06]">
              <span className="text-[#165144] dark:text-[#41B784]">Catch</span> export document
              errors before your shipment gets stuck.
            </h1>

            <p className="text-sm sm:text-base text-ink-2 max-w-xl mx-auto leading-relaxed">
              ExportOps reads your invoices, packing lists, LCs, B/Ls, and UDs — in English and{' '}
              <span className="font-bengali font-medium text-ink-1">বাংলা</span> — checks them
              against each other, and tracks your LC &amp; bond deadlines in one system.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl bg-[#D2E3AA]/85 hover:bg-[#D2E3AA] dark:bg-surface-2 dark:hover:bg-surface-1 border border-[#165144]/15 dark:border-line-strong text-[#165144] dark:text-ink-1 font-semibold text-xs sm:text-sm px-5 py-3 transition-colors shadow-sm"
              >
                <PlayCircle className="w-4 h-4" />
                <span>Try interactive demo</span>
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612] font-semibold text-xs sm:text-sm px-5 py-3 transition-colors shadow-md"
              >
                <span>Start your free 30-day pilot</span>
                <span className="w-4 h-4 rounded bg-white/15 dark:bg-black/15 flex items-center justify-center">
                  <ArrowUpRight className="w-3 h-3" />
                </span>
              </Link>
            </div>
          </div>

          {/* Spacious maritime horizon gap + Bottom 4 Frosted Glass Metric Pills (Waypoint + Global Cargo) */}
          <div className="mt-28 sm:mt-44 lg:mt-52 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { icon: FileCheck2, label: '5 Export Docs Live', sub: 'Invoice · PL · LC · B/L · UD' },
              { icon: ShieldCheck, label: '28 Rules (R01–R28)', sub: 'Zero-hallucination code checks' },
              { icon: Globe2, label: 'English & বাংলা OCR', sub: 'Unicode + Bengali numerals' },
              { icon: Ship, label: 'BD CGP → DE HAM', sub: 'Route map & Bank Pack PDF' },
            ].map((pill) => {
              const Icon = pill.icon;
              return (
                <div
                  key={pill.label}
                  className="rounded-2xl bg-slate-950/60 backdrop-blur-md border border-white/20 px-4 py-3 text-white flex items-center gap-3 shadow-lg"
                >
                  <span className="w-8 h-8 rounded-lg bg-[#D2E3AA]/20 border border-[#D2E3AA]/40 text-[#D2E3AA] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{pill.label}</div>
                    <div className="text-[11px] text-white/75 truncate">{pill.sub}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. Waypoint Editorial Mission Statement + 5 Document Orbit Strip */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-1 border border-line text-[11px] font-semibold uppercase tracking-wider text-ink-3">
              <span className="w-1.5 h-1.5 rounded-full bg-[#165144] dark:bg-[#41B784]" />
              <span>Export Compliance</span>
            </span>
          </div>
          <div className="lg:col-span-9">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-semibold font-display leading-snug tracking-tight text-ink-1">
              From first LC draft to final port presentation, ExportOps checks every garment
              shipment with precision{' '}
              <span className="text-ink-3">
                — one intelligent compliance layer beneath every invoice, packing list, B/L, and UD.
              </span>
            </h2>
          </div>
        </div>

        {/* 5 Document Tiles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {SUPPORTED_DOCS.map((doc) => {
            const Icon = doc.icon;
            return (
              <div
                key={doc.name}
                className="rounded-2xl border border-line bg-surface-1 p-4 flex flex-col justify-between gap-3 hover:border-line-strong transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="w-9 h-9 rounded-xl bg-[#D2E3AA]/55 dark:bg-[#165144]/40 text-[#165144] dark:text-[#D2E3AA] flex items-center justify-center">
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-[#41B784]/15 text-[#165144] dark:text-[#41B784]">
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
      </section>

      {/* 3. Waypoint 2x2 Visual Feature Bento ("Every document, one operating system") */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-16 sm:pb-20 space-y-10">
        <div className="text-center max-w-2xl mx-auto space-y-2.5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-1 border border-line text-[11px] font-semibold uppercase tracking-wider text-ink-3">
            <span>Core Modules</span>
          </span>
          <h2 className="text-3xl sm:text-4xl font-bold font-display text-ink-1 tracking-tight">
            Every export workflow, <span className="text-[#165144] dark:text-[#41B784]">one operating system.</span>
          </h2>
          <p className="text-sm text-ink-2">
            Built specifically for Bangladesh RMG commercial teams, factory groups, and C&amp;F partners.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Card 1: Signature Forest Green Card */}
          <div className="rounded-3xl bg-[#165144] text-white p-7 sm:p-8 min-h-[260px] flex flex-col justify-between relative overflow-hidden shadow-md">
            <div className="flex items-center justify-between">
              <span className="w-10 h-10 rounded-xl bg-[#D2E3AA]/20 border border-[#D2E3AA]/35 text-[#D2E3AA] flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white/10 text-[11px] font-mono text-[#D2E3AA]">
                R01 – R28
              </span>
            </div>
            <div className="space-y-2.5 pt-10">
              <h3 className="text-xl font-bold font-display">28-Rule Discrepancy Engine</h3>
              <p className="text-xs sm:text-sm text-white/80 leading-relaxed max-w-md">
                Catches LC over-utilization, late B/L on-board dates, carton/quantity mismatches,
                unclean B/Ls, and expired UDs before documents reach the bank counter.
              </p>
              <Link
                href="/#rules"
                className="inline-flex items-center gap-1.5 pt-1 text-xs font-semibold text-[#D2E3AA] hover:underline"
              >
                <span>Explore all 28 rules</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Card 2: Terminal Photo Backed Card */}
          <div className="rounded-3xl bg-slate-900 text-white p-7 sm:p-8 min-h-[260px] flex flex-col justify-between relative overflow-hidden shadow-md">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/cargo-terminal.jpg"
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover opacity-55"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/20" />
            <div className="relative z-10 flex items-center justify-between">
              <span className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-sm border border-white/20 text-white flex items-center justify-center">
                <FileCheck2 className="w-5 h-5" />
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-sm text-[11px] font-bengali">
                English + বাংলা OCR
              </span>
            </div>
            <div className="relative z-10 space-y-2 pt-10">
              <h3 className="text-xl font-bold font-display">Review Studio with Highlight Boxes</h3>
              <p className="text-xs sm:text-sm text-white/80 leading-relaxed max-w-md">
                Drop a PDF or snap a phone photo. Verify extracted fields side-by-side against
                highlighted scan coordinates — nothing is final until your team confirms.
              </p>
            </div>
          </div>

          {/* Card 3: Ocean Vessel Photo Backed Card */}
          <div className="rounded-3xl bg-slate-900 text-white p-7 sm:p-8 min-h-[260px] flex flex-col justify-between relative overflow-hidden shadow-md">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/hero-vessel.jpg"
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover object-bottom opacity-50"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/55 to-slate-950/25" />
            <div className="relative z-10 flex items-center justify-between">
              <span className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-sm border border-white/20 text-[#D2E3AA] flex items-center justify-center">
                <Landmark className="w-5 h-5" />
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-sm text-[11px] font-mono">
                BondIQ Ledger
              </span>
            </div>
            <div className="relative z-10 space-y-2 pt-10">
              <h3 className="text-xl font-bold font-display">LC ± Tolerance &amp; UD Auto-Sync</h3>
              <p className="text-xs sm:text-sm text-white/80 leading-relaxed max-w-md">
                Automatically tracks cumulative LC draws against base + upper tolerance and upserts
                confirmed BGMEA/BKMEA Utilization Declarations directly into your bond ledger.
              </p>
            </div>
          </div>

          {/* Card 4: Matte Executive Dark Card */}
          <div className="rounded-3xl bg-[#181A1D] text-white p-7 sm:p-8 min-h-[260px] flex flex-col justify-between border border-white/10 shadow-md">
            <div className="flex items-center justify-between">
              <span className="w-10 h-10 rounded-xl bg-[#41B784]/15 border border-[#41B784]/35 text-[#41B784] flex items-center justify-center">
                <Printer className="w-5 h-5" />
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white/10 text-[11px] font-mono text-white/80">
                PDF Pack · WhatsApp
              </span>
            </div>
            <div className="space-y-2.5 pt-10">
              <h3 className="text-xl font-bold font-display">Bank Submission Pack &amp; Alerts</h3>
              <p className="text-xs sm:text-sm text-white/75 leading-relaxed max-w-md">
                Export an A4 Bank Submission Pack PDF with sign-off blocks, and receive 09:00
                Asia/Dhaka deadline digests via Email (EN/বাংলা) and WhatsApp Cloud API.
              </p>
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 pt-1 text-xs font-semibold text-[#41B784] hover:underline"
              >
                <span>Preview in live demo workspace</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Interactive Live Simulator & 4-Tab Workspace Tour */}
      <section id="platform" className="border-y border-line bg-surface-1 py-16 sm:py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-16">
          <div className="space-y-6">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#165144] dark:text-[#41B784]">
                Interactive Check Preview
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold font-display text-ink-1 tracking-tight">
                Watch discrepancies resolve in real time
              </h2>
              <p className="text-sm text-ink-2">
                Toggle between Before Fix and After Fix on a sample Bangladesh garment invoice
                against LC-2026-0457 (+5% tolerance).
              </p>
            </div>
            <Reveal>
              <HeroSimulator />
            </Reveal>
          </div>

          <div className="space-y-6">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#165144] dark:text-[#41B784]">
                Inside the Control Tower
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold font-display text-ink-1 tracking-tight">
                Explore the four daily workspace views
              </h2>
            </div>
            <Reveal delayMs={60}>
              <ProductTour />
            </Reveal>
          </div>

          {/* 28-Rule Compliance Engine Explorer */}
          <div id="rules" className="space-y-6 pt-4">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#165144] dark:text-[#41B784]">
                Deterministic Rule Catalogue
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold font-display text-ink-1 tracking-tight">
                All 28 compliance checks (R01–R28)
              </h2>
              <p className="text-sm text-ink-2">
                Pure auditable code runs every cross-document comparison — including Bill of Lading
                on-board dates, carton totals, and UD expiry rules.
              </p>
            </div>
            <RuleCatalogueExplorer />
          </div>
        </div>
      </section>

      {/* 5. Deep-Teal Vessel Deck Telemetry & Global Trade Corridor Band */}
      <section id="corridors" className="bg-[#06181a] text-white py-16 sm:py-20 border-y border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold uppercase tracking-wider text-[#D2E3AA]">
              <span>Vessel Telemetry &amp; Global Corridors</span>
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold font-display tracking-tight">
              Built for export teams.{' '}
              <span className="text-[#41B784]">Ready for every vessel cut-off.</span>
            </h2>
            <p className="text-sm text-white/75">
              Inspect live pre-shipment discrepancy pins on the container deck, tick-mark readiness
              schedules, and global routes from Chattogram and Mongla to EU, UK, and US buyer ports.
            </p>
          </div>

          <Reveal>
            <VesselTelemetryView shipments={SAMPLE_TELEMETRY_SHIPMENTS} previewMode />
          </Reveal>

          <ExportRouteMap
            portOfLoading="Chattogram, Bangladesh"
            portOfDischarge="Hamburg, Germany"
            status="ready_to_ship"
            openErrors={0}
            reference="SAMPLE-SHIP-001"
            daysLeft={6}
          />

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pt-4 border-t border-white/10 text-center">
            {[
              { value: '5', label: 'Live Export Doc Types' },
              { value: '28', label: 'Deterministic Rules (R01–R28)' },
              { value: '30 Days', label: 'Free Full-Access Pilot' },
              { value: '100%', label: 'Per-Company RLS Isolation' },
            ].map((stat) => (
              <div key={stat.label} className="space-y-1">
                <div className="text-3xl sm:text-4xl font-bold font-mono text-white">
                  {stat.value}
                </div>
                <div className="text-xs text-white/65">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Production Capabilities + Security + Pricing */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20 space-y-16">
        <div className="space-y-8">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#165144] dark:text-[#41B784]">
              Built for RMG Operations
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold font-display text-ink-1 tracking-tight">
              Production features ready on day one
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <div
                  key={cap.title}
                  className="rounded-2xl border border-line bg-surface-1 p-5 space-y-2.5 hover:border-line-strong transition-colors"
                >
                  <span className="w-9 h-9 rounded-xl bg-[#D2E3AA]/55 dark:bg-[#165144]/40 text-[#165144] dark:text-[#D2E3AA] flex items-center justify-center">
                    <Icon className="w-4 h-4" />
                  </span>
                  <h3 className="text-sm font-bold text-ink-1">{cap.title}</h3>
                  <p className="text-xs text-ink-2 leading-relaxed">{cap.detail}</p>
                </div>
              );
            })}
          </div>

          {/* Honest Security Architecture Strip */}
          <div className="rounded-2xl border border-line bg-surface-1 p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { icon: Database, title: 'Row-Level Isolation', desc: 'PostgreSQL RLS isolates every company table & Storage prefix.' },
              { icon: KeyRound, title: '5-Min Signed URLs', desc: 'Short-lived document links verified against your active session.' },
              { icon: BellRing, title: 'Immutable Audit Log', desc: 'Tracks every AI extraction, human edit, and finding sign-off.' },
              { icon: Trash2, title: 'Full Export & Delete', desc: 'Owners export JSON archives or permanently wipe company data.' },
            ].map((sec) => {
              const Icon = sec.icon;
              return (
                <div key={sec.title} className="flex items-start gap-3">
                  <span className="w-8 h-8 rounded-lg bg-surface-2 border border-line text-[#165144] dark:text-[#41B784] flex items-center justify-center shrink-0 mt-0.5">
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
        </div>

        {/* Pricing Teaser */}
        <div className="space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#165144] dark:text-[#41B784]">
                Simple Plans
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold font-display text-ink-1 tracking-tight">
                Start free for 30 days. Upgrade when your team is ready.
              </h2>
            </div>
            <Link
              href="/pricing"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#165144] dark:text-[#41B784] hover:underline"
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
                      ? 'border-[#165144] dark:border-[#41B784] bg-surface-1 shadow-md ring-1 ring-[#165144]/15'
                      : 'border-line bg-surface-1'
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-base font-bold text-ink-1">
                        <Icon className="w-4 h-4 text-[#165144] dark:text-[#41B784]" />
                        <span>{tier.name}</span>
                      </span>
                      {tier.highlight && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#D2E3AA]/70 dark:bg-[#41B784]/15 text-[#165144] dark:text-[#41B784]">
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
                          <Check className="w-3.5 h-3.5 text-[#41B784] shrink-0" />
                          <span>{lim}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <Link
                    href={tier.name === 'Pilot' ? '/signup' : '/pricing'}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl text-xs font-semibold px-4 py-2.5 transition-colors ${
                      tier.highlight
                        ? 'bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612]'
                        : 'border border-line-strong bg-surface-2 hover:bg-surface-1 text-ink-1'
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
      </section>

      {/* 7. Split Dark FAQ Section (Waypoint Dark FAQ Band) */}
      <section className="bg-[#141619] text-white py-16 sm:py-20 border-t border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold uppercase tracking-wider text-[#D2E3AA]">
              <span>FAQ</span>
            </span>
            <h2 className="text-3xl font-bold font-display tracking-tight">
              Questions, answered honestly.
            </h2>
            <p className="text-sm text-white/70 leading-relaxed">
              Clear answers about AI accuracy, Bengali OCR, bank presentation boundaries, data
              isolation, and billing in Bangladesh before you upload your first LC.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-2 text-xs text-white/80">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/8 border border-white/10">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#41B784]" />
                <span>Human-confirmed only</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/8 border border-white/10">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#41B784]" />
                <span>Paid AI tier in production</span>
              </span>
            </div>
          </div>

          <div className="lg:col-span-7 dark">
            <FaqAccordion items={FAQS} />
          </div>
        </div>
      </section>

      {/* 8. Deep-Teal Aerial Ocean Final CTA Band (Hydraoo × Waypoint Banner) */}
      <section className="relative overflow-hidden bg-[#051d20] text-white py-20 sm:py-24">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/vessel-telemetry.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#041719]/92 via-[#051e20]/65 to-[#041719]/85" />

        <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 text-center space-y-5">
          <h2 className="text-3xl sm:text-4xl font-bold font-display tracking-tight">
            Ready to clear shipments without bank discrepancies?
          </h2>
          <p className="text-sm sm:text-base text-white/80 max-w-xl mx-auto">
            Create your private company workspace in 2 minutes or explore the interactive demo
            sandbox right now.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 rounded-xl bg-[#D2E3AA] hover:bg-white text-[#165144] font-bold text-sm px-6 py-3 transition-colors shadow-lg"
            >
              <span>Start free 30-day pilot</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-xl bg-white/12 hover:bg-white/20 backdrop-blur-md border border-white/25 text-white font-semibold text-sm px-6 py-3 transition-colors"
            >
              <Users className="w-4 h-4 text-[#D2E3AA]" />
              <span>Open Demo Workspace</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
