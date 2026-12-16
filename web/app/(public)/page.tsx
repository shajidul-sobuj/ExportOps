import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Database,
  FileCheck2,
  KeyRound,
  Landmark,
  Lock,
  PlayCircle,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import Reveal from '@/components/public/Reveal';
import IntroFilmPlayer from '@/components/public/IntroFilmPlayer';
import MinimalShowcase from '@/components/public/MinimalShowcase';
import MinimalFaq from '@/components/public/MinimalFaq';
import { PLANS } from '@/lib/plans';
import { formatPlanPrice } from '@/lib/billing/plan-prices';

const PILLARS = [
  {
    step: '01',
    icon: FileCheck2,
    title: 'Extract & Verify in Review Studio',
    detail:
      'Upload PDFs or phone photos of Commercial Invoices, Packing Lists, LCs, B/Ls, and UDs in English or বাংলা. Verify every field side-by-side against highlighted scan boxes before confirming.',
  },
  {
    step: '02',
    icon: ShieldCheck,
    title: '28 Deterministic Checks (R01–R28)',
    detail:
      'Auditable pure code compares quantities, cartons, weights, LC ± tolerance headroom, B/L on-board dates, port alignment, and UD validity before documents reach the bank counter.',
  },
  {
    step: '03',
    icon: Landmark,
    title: 'BondIQ Ledger, Bank Pack & Digests',
    detail:
      'Track cumulative LC utilization and BGMEA/BKMEA UDs automatically, export an A4 Bank Submission Pack PDF, and receive 09:00 Asia/Dhaka Email & WhatsApp deadline alerts.',
  },
];

const SECURITY_FACTS = [
  {
    icon: Database,
    title: 'Row-Level Isolation',
    desc: 'PostgreSQL RLS isolates every company table and storage prefix.',
  },
  {
    icon: KeyRound,
    title: '5-Min Signed URLs',
    desc: 'Short-lived document links verified against your active session.',
  },
  {
    icon: Lock,
    title: 'Human-Confirmed Only',
    desc: 'AI extracts drafts; nothing enters compliance checks without human confirmation.',
  },
  {
    icon: Trash2,
    title: 'Full Export & Wipe',
    desc: 'Workspace owners export full JSON archives or permanently delete company data.',
  },
];

const PRICING_TEASER = [
  {
    name: 'Pilot',
    price: 'Free · 30 days',
    subtitle: 'Evaluate with your real shipments',
    limits: [
      `${PLANS.pilot.shipmentsPerMonth} shipments · ${PLANS.pilot.docsPerMonth} docs / month`,
      `${PLANS.pilot.seats} teammates`,
      'All 28 rules & Bank Pack PDF',
    ],
    highlight: false,
  },
  {
    name: 'Starter',
    price: formatPlanPrice('starter', 'BDT'),
    subtitle: 'For single-factory RMG export teams',
    limits: [
      `${PLANS.starter.shipmentsPerMonth} shipments · ${PLANS.starter.docsPerMonth} docs / month`,
      `${PLANS.starter.seats} teammates`,
      'Email (EN/বাংলা) + in-app alerts & A4 Invoice',
    ],
    highlight: true,
  },
  {
    name: 'Growth',
    price: formatPlanPrice('growth', 'BDT'),
    subtitle: 'For garment groups & C&F operations',
    limits: [
      `${PLANS.growth.shipmentsPerMonth} shipments · ${PLANS.growth.docsPerMonth.toLocaleString('en-US')} docs / month`,
      `${PLANS.growth.seats} teammates`,
      'Multi-company switcher & priority onboarding',
    ],
    highlight: false,
  },
];

const FAQS = [
  {
    q: 'Does ExportOps file directly with Customs or our bank?',
    a: 'No. ExportOps is a pre-submission compliance control tower. Your commercial team reviews extracted fields, clears discrepancies, and exports the A4 Bank Submission Pack PDF for your bank or C&F agent.',
  },
  {
    q: 'How accurate is extraction on stamped scans and Bengali script?',
    a: 'Every PDF or phone photo runs through our Gemini vision + OCR field-box pipeline and opens in Review Studio with highlighted bounding boxes. Bengali Unicode script is preserved as printed, and nothing is saved until a human confirms.',
  },
  {
    q: 'Are our commercial invoices and LCs used to train AI models?',
    a: 'No. Production deployments run on the paid Gemini API tier with strict per-company PostgreSQL RLS and 5-minute signed URLs. Owners can export or permanently delete all company data anytime.',
  },
  {
    q: 'Can we test ExportOps before setting up our company?',
    a: 'Yes. Open the interactive Demo Workspace on the login page to inspect sample shipments, the Review Studio, all 28 rules, and BondIQ immediately.',
  },
];

export default function LandingPage() {
  return (
    <div className="bg-app text-ink-1">
      {/* 1. Minimal Editorial Maritime Hero */}
      <section className="relative overflow-hidden bg-white dark:bg-[#121417] pt-16 sm:pt-24">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center space-y-6 relative z-10">
          <Reveal y={10}>
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/90 dark:bg-white/[0.06] border border-line text-xs font-medium text-ink-2 shadow-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-[#41B784]" />
              <span>Pre-shipment compliance for Bangladesh RMG</span>
            </span>
          </Reveal>

          <Reveal delayMs={60} y={14}>
            <h1 className="text-4xl/[1.08] sm:text-5xl/[1.06] lg:text-[62px]/[1.06] font-bold font-display tracking-tight text-ink-1">
              Catch LC &amp; document errors{' '}
              <span className="text-[#165144] dark:text-[#41B784]">before the bank does.</span>
            </h1>
          </Reveal>

          <Reveal delayMs={120} y={12}>
            <p className="text-base sm:text-lg text-ink-2 max-w-2xl mx-auto leading-relaxed">
              Verify Commercial Invoices, Packing Lists, LCs, Bills of Lading, and UDs in English
              and <span lang="bn" className="font-bengali">বাংলা</span> — backed by 28 deterministic rules.
            </p>
          </Reveal>

          <Reveal delayMs={180} y={10}>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 rounded-full bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612] font-semibold text-sm px-6 py-3 transition-colors shadow-md"
              >
                <span>Start free 30-day pilot</span>
                <ArrowUpRight className="w-4 h-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-full bg-white/90 hover:bg-white dark:bg-white/[0.06] dark:hover:bg-white/[0.1] border border-line-strong text-ink-1 font-medium text-sm px-6 py-3 transition-colors"
              >
                <PlayCircle className="w-4 h-4 text-[#165144] dark:text-[#41B784]" />
                <span>Open Demo Workspace</span>
              </Link>
            </div>
          </Reveal>
        </div>

        {/* Serene Ocean Horizon Visual */}
        <Reveal delayMs={220} y={18} className="relative mt-12 sm:mt-14 max-w-6xl mx-auto px-4 sm:px-6">
          <div className="relative rounded-t-3xl overflow-hidden border border-b-0 border-line shadow-2xl h-[300px] sm:h-[400px] lg:h-[440px]">
            {/* Light mode: luminous white-to-ocean Waypoint horizon */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/hero-vessel.jpg"
              alt="Container vessel sailing across open ocean carrying export garment shipments"
              className="w-full h-full object-cover object-center dark:hidden"
            />
            {/* Dark mode: seamless deep-teal maritime vessel */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/vessel-telemetry.jpg"
              alt="Container vessel sailing across deep ocean waters carrying export garment shipments"
              className="hidden dark:block w-full h-full object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-white/55 dark:from-[#0d1919]/75 to-transparent"
            />
            <div
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#08171a]/85 via-[#08171a]/35 to-transparent"
            />

            {/* Minimal Understated Bottom Bar */}
            <div className="absolute inset-x-0 bottom-0 px-5 py-4 flex flex-wrap items-center justify-center sm:justify-between gap-3 text-xs text-white/90">
              <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-1.5 font-medium">
                <span>5 Export Document Types</span>
                <span className="text-white/35">·</span>
                <span>28 Rules (R01–R28)</span>
                <span className="text-white/35">·</span>
                <span lang="bn" className="font-bengali">English + বাংলা OCR</span>
              </div>
              <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.12] backdrop-blur-md border border-white/15 font-mono text-[11px] text-[#D2E3AA]">
                Chattogram · Mongla · Global
              </span>
            </div>
          </div>
        </Reveal>
      </section>

      {/* 1.5. Beat-Synced Product Intro Film (Muted Autoplay Loop + Sound Toggle Only) */}
      <section aria-label="ExportOps product feature film" className="max-w-5xl mx-auto px-4 sm:px-6 pt-16 sm:pt-24">
        <Reveal>
          <IntroFilmPlayer />
        </Reveal>
      </section>

      {/* 2. Three Minimal Workflow Pillars */}
      <section id="how-it-works" className="max-w-6xl mx-auto px-4 sm:px-6 py-20 sm:py-28 space-y-14 scroll-mt-20">
        <Reveal className="max-w-2xl space-y-3">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#165144] dark:text-[#41B784]">
            How it works
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold font-display tracking-tight text-ink-1">
            One calm workflow from LC draft to bank presentation.
          </h2>
        </Reveal>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {PILLARS.map((p, idx) => {
            const Icon = p.icon;
            return (
              <Reveal key={p.step} delayMs={idx * 70}>
                <div className="h-full rounded-2xl bg-surface-1 border border-line p-6 sm:p-7 flex flex-col justify-between gap-6 hover:border-line-strong transition-colors">
                  <div className="flex items-center justify-between">
                    <span className="w-10 h-10 rounded-xl bg-[#D2E3AA]/55 dark:bg-[#165144]/40 text-[#165144] dark:text-[#D2E3AA] flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </span>
                    <span className="font-mono text-xs text-ink-3">{p.step}</span>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-base font-bold font-display text-ink-1">{p.title}</h3>
                    <p className="text-sm text-ink-2 leading-relaxed">{p.detail}</p>
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* 3. Single Unified Interactive Product Preview (Zero Clutter) */}
      <section id="platform" className="border-y border-line bg-surface-1 py-20 sm:py-28 scroll-mt-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
          <Reveal className="text-center max-w-2xl mx-auto space-y-3">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#165144] dark:text-[#41B784]">
              Interactive Preview
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold font-display tracking-tight text-ink-1">
              Explore the platform without the noise.
            </h2>
          </Reveal>

          <Reveal delayMs={80}>
            <MinimalShowcase />
          </Reveal>
        </div>
      </section>

      {/* 4. Minimal Architecture & Security Strip */}
      <section id="security" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20 scroll-mt-20">
        <Reveal>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 border-b border-line pb-16">
            {SECURITY_FACTS.map((sec) => {
              const Icon = sec.icon;
              return (
                <div key={sec.title} className="space-y-2.5">
                  <Icon className="w-4 h-4 text-[#165144] dark:text-[#41B784]" />
                  <h3 className="text-sm font-semibold text-ink-1">{sec.title}</h3>
                  <p className="text-xs text-ink-3 leading-relaxed">{sec.desc}</p>
                </div>
              );
            })}
          </div>
        </Reveal>

        {/* 5. Restrained Pricing Teaser */}
        <div id="pricing" className="pt-16 space-y-10 scroll-mt-20">
          <Reveal className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2 max-w-xl">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#165144] dark:text-[#41B784]">
                Pricing
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-ink-1">
                Start free for 30 days. Scale when ready.
              </h2>
            </div>
            <Link
              href="/pricing"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#165144] dark:text-[#41B784] hover:underline"
            >
              <span>Compare full plans</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {PRICING_TEASER.map((tier, idx) => (
              <Reveal key={tier.name} delayMs={idx * 60}>
                <div
                  className={`h-full rounded-2xl border p-6 flex flex-col justify-between gap-6 ${
                    tier.highlight
                      ? 'border-[#165144] dark:border-[#41B784] bg-surface-1 shadow-sm'
                      : 'border-line bg-surface-1'
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-base font-bold text-ink-1">{tier.name}</span>
                      {tier.highlight && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#D2E3AA]/70 dark:bg-[#41B784]/15 text-[#165144] dark:text-[#41B784]">
                          Popular
                        </span>
                      )}
                    </div>
                    <div>
                      <div className="text-xl font-bold font-mono text-ink-1">{tier.price}</div>
                      <div className="text-xs text-ink-3 mt-1">{tier.subtitle}</div>
                    </div>
                    <ul className="space-y-2 text-xs text-ink-2 pt-2">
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
                    <span>{tier.name === 'Pilot' ? 'Start free pilot' : 'View details'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Minimal Split FAQ */}
      <section id="faq" className="border-t border-line bg-surface-1 py-20 sm:py-24 scroll-mt-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <Reveal className="lg:col-span-4 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#165144] dark:text-[#41B784]">
              FAQ
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-ink-1">
              Clear answers before you start.
            </h2>
            <p className="text-sm text-ink-3 leading-relaxed">
              Honest details on OCR accuracy, data isolation, and daily RMG export workflows.
            </p>
          </Reveal>

          <Reveal delayMs={60} className="lg:col-span-8">
            <MinimalFaq items={FAQS} />
          </Reveal>
        </div>
      </section>

      {/* 7. Serene Deep-Teal Ocean Final CTA */}
      <section className="dark-stage relative overflow-hidden bg-[#051d20] text-white py-20 sm:py-24">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/vessel-telemetry.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#041719]/[0.92] via-[#051e20]/70 to-[#041719]/85" />

        <Reveal className="relative z-10 max-w-2xl mx-auto px-4 sm:px-6 text-center space-y-5">
          <h2 className="text-3xl sm:text-4xl font-bold font-display tracking-tight">
            Ready for discrepancy-free bank submissions?
          </h2>
          <p className="text-sm sm:text-base text-white/80">
            Launch your private workspace in two minutes or test everything live in the Demo
            Workspace.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 rounded-full bg-[#D2E3AA] hover:bg-white text-[#165144] font-bold text-sm px-6 py-3 transition-colors shadow-lg"
            >
              <span>Start free 30-day pilot</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/25 text-white font-medium text-sm px-6 py-3 transition-colors"
            >
              <span>Open Demo Workspace</span>
            </Link>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
