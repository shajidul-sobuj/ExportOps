import Link from 'next/link';
import { ArrowUpRight, Check, Database, Download, KeyRound, ShieldOff } from 'lucide-react';
import FaqAccordion from '@/components/public/FaqAccordion';
import PhotoHero from '@/components/public/landing/PhotoHero';
import HeroCheckConsole from '@/components/public/landing/HeroCheckConsole';
import CapabilitiesBento from '@/components/public/landing/CapabilitiesBento';
import PricingTeaser from '@/components/public/landing/PricingTeaser';
import { LANDING_FAQS, buildFaqJsonLd } from '@/lib/faq-data';
import { SITE_CONFIG } from '@/lib/site-config';

/**
 * Landing narrative, one job per section (see docs/DECISIONS.md):
 * 1 Hero (value + CTAs) · 2 Proof (an error caught) · 3 Capabilities · 4 Trust ·
 * 5 Pricing · 6 FAQ · 7 Final CTA. Each product fact is told once.
 */

const STEPS = [
  { n: '01', title: 'Upload', body: 'Invoice, packing list, LC, B/L and UD as a PDF or a phone photo.' },
  { n: '02', title: 'Confirm', body: 'Check each extracted value beside its source. Nothing is used until you do.' },
  { n: '03', title: 'Check', body: 'The same documents always give the same result, with the reason and the fix.' },
  { n: '04', title: 'Submit', body: 'Clear the findings at your desk, then hand the bank a clean pack.' },
];

const SECURITY_FACTS = [
  {
    icon: Database,
    title: 'Row-level isolation',
    desc: 'PostgreSQL RLS separates every company table and storage prefix.',
  },
  {
    icon: KeyRound,
    title: '5-minute signed links',
    desc: 'Short-lived document URLs, checked against your active session.',
  },
  {
    icon: ShieldOff,
    title: 'Never used for AI training',
    desc: 'Your invoices and LCs are processed for your workspace only.',
  },
  {
    icon: Download,
    title: 'Full export and wipe',
    desc: 'Owners can download a JSON archive or permanently delete company data.',
  },
];

const H2 = 'text-3xl sm:text-4xl font-bold font-display tracking-tight text-ink-1 text-balance';
const LEAD = 'text-sm sm:text-base text-ink-2 leading-relaxed';
const CONTAINER = 'max-w-6xl mx-auto px-4 sm:px-6 lg:px-8';

export default function LandingPage() {
  return (
    <div className="bg-app text-ink-1">
      {/* 1. Hero: one photo, value, primary CTA */}
      <PhotoHero />

      {/* 2. Proof: ExportOps catching an invoice / packing-list mismatch */}
      <section
        id="how-it-works"
        aria-labelledby="proof-heading"
        className="border-b border-line bg-surface-1 pt-10 sm:pt-14 pb-16 sm:pb-24 scroll-mt-20"
      >
        <div className={`${CONTAINER} space-y-10`}>
          <div className="max-w-2xl space-y-2.5">
            <h2 id="proof-heading" className={H2}>
              See a quantity mismatch caught before it reaches the bank.
            </h2>
            <p className={LEAD}>
              A sample shipment with five documents. Let the preview play, or pick a step under it
              to see how ExportOps reads, checks, flags and clears it.
            </p>
          </div>

          <HeroCheckConsole />

          <ol
            aria-label="How ExportOps works"
            className="grid grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-6 border-t border-line pt-8"
          >
            {STEPS.map((s) => (
              <li key={s.n} className="space-y-1.5">
                <p className="font-mono text-xs tabular-nums text-ink-3">{s.n}</p>
                <h3 className="text-base font-semibold text-ink-1">{s.title}</h3>
                <p className="text-sm text-ink-2 leading-relaxed">{s.body}</p>
              </li>
            ))}
          </ol>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border border-line bg-canvas px-5 py-4 sm:px-6">
            <p className="text-sm sm:text-base text-ink-1">
              Run the same checks on your own documents, free for 30 days.
            </p>
            <Link
              href="/signup"
              className="inline-flex w-full sm:w-auto shrink-0 justify-center items-center gap-2 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0B1612] font-semibold text-sm h-11 px-5 transition-colors"
            >
              Start free 30-day pilot
            </Link>
          </div>
        </div>
      </section>

      {/* 3. Capabilities: what the workspace gives you after the proof */}
      <section id="platform" aria-labelledby="platform-heading" className="py-20 sm:py-28 scroll-mt-20">
        <div className={`${CONTAINER} space-y-12`}>
          <div className="max-w-2xl space-y-3">
            <h2 id="platform-heading" className={H2}>
              Everything between the LC draft and the bank counter.
            </h2>
            <p className={LEAD}>
              One place for your commercial team to read documents, track balances and deadlines,
              and prepare a submission the bank has nothing to reject in.
            </p>
          </div>
          <CapabilitiesBento />
        </div>
      </section>

      {/* 4. Trust: security and Bangladesh RMG fit */}
      <section
        id="security"
        aria-labelledby="security-heading"
        className="border-y border-line bg-surface-1 py-20 sm:py-24 scroll-mt-20"
      >
        <div className={`${CONTAINER} grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12`}>
          <div className="lg:col-span-7 space-y-8">
            <div className="max-w-xl space-y-3">
              <h2 id="security-heading" className={H2}>
                Your LCs stay yours.
              </h2>
              <p className={LEAD}>
                AI reads, rules judge, and a person confirms. Your documents are isolated per
                company from upload to deletion.
              </p>
            </div>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {SECURITY_FACTS.map((sec) => {
                const Icon = sec.icon;
                return (
                  <li key={sec.title} className="rounded-2xl border border-line bg-canvas p-5 space-y-2">
                    <Icon className="w-4 h-4 text-[#165144] dark:text-[#41B784]" aria-hidden="true" />
                    <h3 className="text-sm font-semibold text-ink-1">{sec.title}</h3>
                    <p className="text-sm text-ink-2 leading-relaxed">{sec.desc}</p>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="dark-stage lg:col-span-5 relative overflow-hidden rounded-2xl border border-line bg-[#051d20] text-white min-h-[22rem] flex">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/ocean-vessel-topdown.jpg"
              alt=""
              aria-hidden="true"
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-[#041412]/[0.72]" />
            <div className="relative z-10 mt-auto p-6 sm:p-7 space-y-4">
              <h3 className="text-lg font-bold text-white">Made for Bangladesh RMG</h3>
              <ul className="space-y-2.5 text-sm text-white/90">
                {[
                  <>
                    <span className="font-bengali leading-relaxed">বাংলা</span> kept exactly as
                    printed, never translated
                  </>,
                  <>Amounts in BDT and USD, deadlines in Asia/Dhaka time</>,
                  <>Unreadable fields come back blank with a warning, never guessed</>,
                  <>You stay in control: ExportOps prepares, your team files</>,
                ].map((item, i) => (
                  <li key={i} className="flex gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#41B784]" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Pricing */}
      <section id="pricing" aria-labelledby="pricing-heading" className="py-20 sm:py-24 scroll-mt-20">
        <div className={`${CONTAINER} space-y-10`}>
          <div className="max-w-2xl space-y-2.5">
            <h2 id="pricing-heading" className={H2}>
              Start free for 30 days. Scale when ready.
            </h2>
            <p className={LEAD}>
              Three transparent plans for Bangladesh RMG export teams, with identical compliance
              rules and clear monthly limits.
            </p>
          </div>
          <PricingTeaser />
        </div>
      </section>

      {/* 6. FAQ */}
      <section
        id="faq"
        aria-labelledby="faq-heading"
        className="border-t border-line bg-surface-1 py-20 sm:py-24 scroll-mt-20"
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(buildFaqJsonLd(LANDING_FAQS)).replace(/</g, '\\u003c'),
          }}
        />
        <div className={CONTAINER}>
          <FaqAccordion items={LANDING_FAQS} supportEmail={SITE_CONFIG.supportEmail ?? undefined} />
        </div>
      </section>

      {/* 7. Final call to action */}
      <section className="dark-stage relative overflow-hidden bg-[#051d20] text-white py-20 sm:py-28">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/vessel-telemetry.jpg"
          alt=""
          aria-hidden="true"
          loading="lazy"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-50"
        />
        <div className="absolute inset-0 bg-[#041719]/80" />

        <div className="relative z-10 max-w-2xl mx-auto px-4 sm:px-6 text-center space-y-5">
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
              className="inline-flex items-center gap-2 rounded-xl bg-[#D2E3AA] hover:bg-white text-[#165144] font-bold text-sm h-11 px-5 transition-colors"
            >
              <span>Start free 30-day pilot</span>
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white font-medium text-sm h-11 px-5 transition-colors"
            >
              <span>Open Demo Workspace</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
