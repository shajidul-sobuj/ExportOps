import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Database,
  KeyRound,
  Lock,
  PlayCircle,
  Trash2,
} from 'lucide-react';
import IntroFilmPlayer from '@/components/public/IntroFilmPlayer';
import MinimalShowcase from '@/components/public/MinimalShowcase';
import FaqAccordion from '@/components/public/FaqAccordion';
import HeroCheckConsole from '@/components/public/landing/HeroCheckConsole';
import WorkflowSteps from '@/components/public/landing/WorkflowSteps';
import RuleTicker from '@/components/public/landing/RuleTicker';
import BangladeshBento from '@/components/public/landing/BangladeshBento';
import CountUp from '@/components/public/landing/CountUp';
import { PLANS } from '@/lib/plans';
import { formatPlanPrice } from '@/lib/billing/plan-prices';

const STATS = [
  { value: 28, suffix: '', label: 'deterministic rules, R01–R28' },
  { value: 5, suffix: '', label: 'export document types cross-checked' },
  { value: 2, suffix: '', label: 'scripts read: English and বাংলা' },
  { value: 100, suffix: '%', label: 'of fields confirmed by a person' },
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

// Limits and prices come from lib/plans.ts and lib/billing/plan-prices.ts.
const PRICING_TEASER = [
  {
    name: 'Pilot',
    price: 'Free · 30 days',
    subtitle: 'Try it with your real shipments',
    limits: [
      `${PLANS.pilot.shipmentsPerMonth} shipments / month`,
      `${PLANS.pilot.docsPerMonth} documents / month`,
      `${PLANS.pilot.seats} team seats · all 28 rules`,
    ],
    highlight: false,
  },
  {
    name: 'Starter',
    price: formatPlanPrice('starter', 'USD'),
    subtitle: 'For exporters shipping regularly against LCs',
    limits: [
      `${PLANS.starter.shipmentsPerMonth} shipments / month`,
      `${PLANS.starter.docsPerMonth} documents / month`,
      `${PLANS.starter.seats} team seats · email & WhatsApp alerts`,
    ],
    highlight: true,
  },
  {
    name: 'Growth',
    price: formatPlanPrice('growth', 'USD'),
    subtitle: 'For factory groups and C&F agents',
    limits: [
      `${PLANS.growth.shipmentsPerMonth} shipments / month`,
      `${PLANS.growth.docsPerMonth.toLocaleString('en-US')} documents / month`,
      `${PLANS.growth.seats} team seats · multi-company switcher`,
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

const EYEBROW = 'text-xs font-semibold uppercase tracking-widest text-[#165144] dark:text-[#41B784]';
const H2 = 'text-3xl sm:text-4xl font-bold font-display tracking-tight text-ink-1';

/** Staggered entrance for hero lines (CSS only, so it runs without JavaScript). */
function rise(delayMs: number) {
  return { className: 'animate-rise-in', style: { animationDelay: `${delayMs}ms` } };
}

export default function LandingPage() {
  return (
    <div className="bg-app text-ink-1">
      {/* 1. Hero: promise on the left, the product doing its job on the right */}
      <section className="relative overflow-hidden border-b border-line bg-canvas">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-dot-grid [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]"
        />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 sm:pt-20 pb-16 sm:pb-24 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
            <div {...rise(0)}>
              <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-surface-1 border border-line text-xs font-medium text-ink-2 shadow-sm">
                <span className="w-1.5 h-1.5 rounded-full bg-[#41B784]" />
                <span>Pre-shipment compliance for Bangladesh RMG</span>
              </span>
            </div>

            <h1
              {...rise(80)}
              className="animate-rise-in text-4xl sm:text-5xl lg:text-[3.5rem] font-bold font-display tracking-[-0.03em] leading-[1.08] text-ink-1"
            >
              Catch LC &amp; document errors{' '}
              <span className="text-[#165144] dark:text-[#41B784]">before the bank does.</span>
            </h1>

            <p
              {...rise(160)}
              className="animate-rise-in text-base sm:text-lg text-ink-2 max-w-xl mx-auto lg:mx-0 leading-relaxed"
            >
              ExportOps reads your Commercial Invoice, Packing List, LC, Bill of Lading and UD in
              English and <span className="font-bengali">বাংলা</span>, then runs 28 deterministic
              checks so the bank finds nothing to reject.
            </p>

            <div {...rise(240)}>
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3">
                <Link
                  href="/signup"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612] font-semibold text-sm h-11 px-5 transition-colors shadow-md"
                >
                  <span>Start free 30-day pilot</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-xl bg-surface-1 hover:bg-surface-2 border border-line-strong text-ink-1 font-medium text-sm h-11 px-5 transition-colors"
                >
                  <PlayCircle className="w-4 h-4 text-[#165144] dark:text-[#41B784]" />
                  <span>Open Demo Workspace</span>
                </Link>
              </div>
            </div>

            <ul
              {...rise(320)}
              className="animate-rise-in flex flex-wrap items-center justify-center lg:justify-start gap-x-5 gap-y-2 text-xs text-ink-3"
            >
              {['No card needed', 'Your data is never used for training', 'Set up in two minutes'].map((t) => (
                <li key={t} className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784]" />
                  {t}
                </li>
              ))}
            </ul>
          </div>

          <div {...rise(200)} className="animate-rise-in lg:col-span-6">
            <HeroCheckConsole />
          </div>
        </div>
      </section>

      {/* 2. Proof in numbers */}
      <section aria-label="ExportOps in numbers" className="border-b border-line bg-surface-1">
        <dl className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-2 lg:grid-cols-4 gap-y-8 gap-x-6">
          {STATS.map((s) => (
            <div key={s.label} className="text-center lg:text-left lg:border-l lg:border-line lg:pl-6 first:lg:border-l-0 first:lg:pl-0">
              <dt className="sr-only">{s.label}</dt>
              <dd className="space-y-1">
                <span className="block text-3xl sm:text-4xl font-bold font-display tabular-nums text-ink-1">
                  <CountUp value={s.value} />
                  {s.suffix}
                </span>
                <span aria-hidden="true" className="block text-xs sm:text-sm text-ink-3">
                  {s.label.includes('বাংলা') ? (
                    <>
                      scripts read: English and <span className="font-bengali">বাংলা</span>
                    </>
                  ) : (
                    s.label
                  )}
                </span>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* 3. How it works */}
      <section id="how-it-works" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 space-y-12">
        <div className="reveal-on-scroll max-w-2xl space-y-3">
          <p className={EYEBROW}>How it works</p>
          <h2 className={H2}>One calm workflow from LC draft to bank counter.</h2>
          <p className="text-sm sm:text-base text-ink-2 leading-relaxed">
            Four steps your commercial team already knows, without the late-night cross-checking.
          </p>
        </div>
        <WorkflowSteps />
      </section>

      {/* 4. The rule catalogue in motion */}
      <section className="border-y border-line bg-surface-1 py-16 sm:py-20 space-y-10">
        <div className="reveal-on-scroll max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl space-y-3">
            <p className={EYEBROW}>28 checks, every shipment</p>
            <h2 className={H2}>The discrepancies banks reject for, caught first.</h2>
            <p className="text-sm sm:text-base text-ink-2 leading-relaxed">
              Plain, auditable code, not a guess: the same documents always give the same result,
              and every finding explains why it matters and how to fix it.
            </p>
          </div>
          <Link
            href="/help#rules"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#165144] dark:text-[#41B784] hover:underline"
          >
            <span>Browse the rule catalogue</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <RuleTicker />
      </section>

      {/* 5. Made for Bangladesh */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 space-y-12">
        <div className="reveal-on-scroll max-w-2xl space-y-3">
          <p className={EYEBROW}>Made for Bangladesh RMG</p>
          <h2 className={H2}>Built around how garment exports really work here.</h2>
        </div>
        <BangladeshBento />
      </section>

      {/* 6. Product film */}
      <section aria-label="ExportOps product feature film" className="max-w-5xl mx-auto px-4 sm:px-6 pb-20 sm:pb-28">
        <div className="reveal-on-scroll">
          <IntroFilmPlayer />
        </div>
      </section>

      {/* 7. Interactive preview */}
      <section id="platform" className="border-y border-line bg-surface-1 py-20 sm:py-28">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="reveal-on-scroll text-center max-w-2xl mx-auto space-y-3">
            <p className={EYEBROW}>Interactive preview</p>
            <h2 className={H2}>Try it right here, no account needed.</h2>
          </div>
          <MinimalShowcase />
        </div>
      </section>

      {/* 8. Security */}
      <section id="security" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-24 space-y-10">
        <div className="reveal-on-scroll max-w-2xl space-y-3">
          <p className={EYEBROW}>Security</p>
          <h2 className={H2}>Your LCs stay yours.</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {SECURITY_FACTS.map((sec) => {
            const Icon = sec.icon;
            return (
              <div
                key={sec.title}
                className="reveal-on-scroll rounded-2xl border border-line bg-surface-1 p-5 space-y-2.5 hover:border-line-strong transition-colors"
              >
                <Icon className="w-4 h-4 text-[#165144] dark:text-[#41B784]" />
                <h3 className="text-sm font-semibold text-ink-1">{sec.title}</h3>
                <p className="text-xs text-ink-3 leading-relaxed">{sec.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 9. Pricing teaser */}
      <section className="border-t border-line bg-surface-1 py-20 sm:py-24">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="reveal-on-scroll flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-3 max-w-xl">
              <p className={EYEBROW}>Pricing</p>
              <h2 className={H2}>Start free for 30 days. Scale when ready.</h2>
            </div>
            <Link
              href="/pricing"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#165144] dark:text-[#41B784] hover:underline"
            >
              <span>Compare full plans</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {PRICING_TEASER.map((tier) => (
              <div
                key={tier.name}
                className={`reveal-on-scroll h-full rounded-2xl border p-6 flex flex-col justify-between gap-6 bg-canvas transition-colors ${
                  tier.highlight
                    ? 'border-[#165144] dark:border-[#41B784] shadow-md'
                    : 'border-line hover:border-line-strong'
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
                    <div className="text-2xl font-bold font-mono tabular-nums text-ink-1">{tier.price}</div>
                    <div className="text-xs text-ink-3 mt-1">{tier.subtitle}</div>
                  </div>
                  <ul className="space-y-2 text-xs text-ink-2 pt-2">
                    {tier.limits.map((lim) => (
                      <li key={lim} className="flex items-center gap-2 tabular-nums">
                        <Check className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784] shrink-0" />
                        <span>{lim}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href={tier.name === 'Pilot' ? '/signup' : '/pricing'}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl text-xs font-semibold h-9 px-3.5 transition-colors ${
                    tier.highlight
                      ? 'bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612]'
                      : 'border border-line-strong bg-surface-2 hover:bg-surface-1 text-ink-1'
                  }`}
                >
                  <span>{tier.name === 'Pilot' ? 'Start free pilot' : 'View details'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 10. FAQ */}
      <section className="border-t border-line py-20 sm:py-24">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="reveal-on-scroll lg:col-span-4 space-y-3">
            <p className={EYEBROW}>FAQ</p>
            <h2 className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-ink-1">
              Clear answers before you start.
            </h2>
            <p className="text-sm text-ink-3 leading-relaxed">
              Honest details on OCR accuracy, data isolation, and daily RMG export workflows.
            </p>
          </div>
          <div className="lg:col-span-8">
            <FaqAccordion items={FAQS} />
          </div>
        </div>
      </section>

      {/* 11. Final call to action on a dark maritime stage */}
      <section className="dark-stage relative overflow-hidden bg-[#051d20] text-white py-20 sm:py-28">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/vessel-telemetry.jpg"
          alt=""
          aria-hidden="true"
          loading="lazy"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#041719]/92 via-[#051e20]/70 to-[#041719]/85" />

        <div className="reveal-on-scroll relative z-10 max-w-2xl mx-auto px-4 sm:px-6 text-center space-y-5">
          <h2 className="text-3xl sm:text-4xl font-bold font-display tracking-tight">
            Ready for discrepancy-free bank submissions?
          </h2>
          <p className="text-sm sm:text-base text-white/80">
            Launch your private workspace in two minutes, or explore everything in the Demo
            Workspace first.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 rounded-xl bg-[#D2E3AA] hover:bg-white text-[#165144] font-bold text-sm h-11 px-5 transition-colors shadow-lg"
            >
              <span>Start free 30-day pilot</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/25 text-white font-medium text-sm h-11 px-5 transition-colors"
            >
              <span>Open Demo Workspace</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
