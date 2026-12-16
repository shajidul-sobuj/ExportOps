import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Banknote,
  ChevronRight,
  Database,
  Download,
  FileCheck2,
  KeyRound,
  Languages,
  ListChecks,
  ScanSearch,
  ShieldOff,
  Upload,
  UserCheck,
} from 'lucide-react';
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
  { n: 1, icon: Upload, title: 'Upload', body: 'Invoice, packing list, LC, B/L and UD as a PDF or a phone photo.' },
  { n: 2, icon: UserCheck, title: 'Confirm', body: 'Check each extracted value beside its source. Nothing is used until you do.' },
  { n: 3, icon: ListChecks, title: 'Check', body: '28 rules give the same result every time, with the reason and the fix.' },
  { n: 4, icon: FileCheck2, title: 'Submit', body: 'Clear the findings at your desk, then hand the bank a clean A4 pack.' },
];

const RMG_FIT = [
  { icon: Banknote, title: 'BDT and USD', body: 'Deadlines and alerts in Asia/Dhaka time.' },
  { icon: ScanSearch, title: 'No guessing', body: 'Unreadable fields come back blank with a warning.' },
  { icon: UserCheck, title: 'You stay in control', body: 'ExportOps prepares; your team files with the bank.' },
];

/** A document's path through ExportOps, from upload to deletion. */
const DOC_LIFECYCLE = [
  {
    icon: Database,
    stage: 'Upload',
    title: 'Stored under your company only',
    desc: 'PostgreSQL row-level security separates every company table and storage prefix.',
    spec: 'RLS by company',
  },
  {
    icon: KeyRound,
    stage: 'Open',
    title: 'Links that expire',
    desc: 'Document URLs are signed for 5 minutes and checked against your active session.',
    spec: 'Expires in 5 min',
  },
  {
    icon: ShieldOff,
    stage: 'Read',
    title: 'Never used for AI training',
    desc: 'Invoices and LCs are processed for your workspace and nothing else.',
    spec: 'No model training',
  },
  {
    icon: Download,
    stage: 'Leave',
    title: 'Export or wipe at any time',
    desc: 'Owners can download a JSON archive or permanently delete company data.',
    spec: 'JSON archive',
  },
];

const H2 = 'text-[1.875rem]/[1.18] sm:text-[2.25rem]/[1.16] font-bold font-display tracking-[-0.02em] text-ink-1 text-balance';
const LEAD = 'text-[0.9375rem]/[1.65] sm:text-base/[1.65] text-ink-2';
const CONTAINER = 'max-w-6xl mx-auto px-4 sm:px-6 lg:px-8';

export default function LandingPage() {
  return (
    <div className="bg-canvas text-ink-1">
      {/* 1. Hero: one photo, value, primary CTA */}
      <PhotoHero />

      {/* 2. Proof: ExportOps catching an invoice / packing-list mismatch */}
      <section
        id="how-it-works"
        aria-labelledby="proof-heading"
        className="border-b border-line bg-surface-1 pt-10 sm:pt-14 pb-16 sm:pb-24 scroll-mt-20"
      >
        <div className={`${CONTAINER} space-y-10`}>
          <div className="max-w-2xl space-y-3">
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
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5"
          >
            {STEPS.map((s, i) => {
              const Icon = s.icon;
              return (
                <li
                  key={s.n}
                  className="relative rounded-2xl border border-line bg-canvas p-5 flex gap-4 sm:block sm:space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft/50 text-[#165144] dark:bg-[#165144]/40 dark:text-[#D2E3AA]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="hidden sm:inline text-xs font-medium tabular-nums text-ink-3">
                      Step {s.n} of {STEPS.length}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-base/[1.35] font-bold font-display tracking-[-0.01em] text-ink-1">
                      <span className="sm:hidden tabular-nums text-ink-3">{s.n}. </span>
                      {s.title}
                    </h3>
                    <p className="text-sm text-ink-2 leading-relaxed">{s.body}</p>
                  </div>
                  {i < STEPS.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="hidden lg:flex absolute top-1/2 -right-[22px] z-10 h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-surface-1 text-ink-3"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </span>
                  )}
                </li>
              );
            })}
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
      <section id="platform" aria-labelledby="platform-heading" className="py-16 sm:py-24 scroll-mt-20">
        <div className={`${CONTAINER} space-y-10 sm:space-y-12`}>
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
        className="border-y border-line bg-surface-1 py-16 sm:py-24 scroll-mt-20"
      >
        <div className={`${CONTAINER} space-y-10 sm:space-y-12`}>
          <div className="max-w-2xl space-y-3">
            <h2 id="security-heading" className={H2}>
              Your LCs stay yours.
            </h2>
            <p className={LEAD}>
              AI reads, rules judge, and a person confirms. Here is what happens to a document from
              the moment you upload it to the day you delete it.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-stretch">
            <div className="lg:col-span-7 flex flex-col overflow-hidden rounded-2xl border border-line bg-canvas">
              <div className="flex items-center justify-between gap-3 border-b border-line bg-surface-2/70 px-5 sm:px-6 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-3">
                <span>Document lifecycle · Upload to deletion</span>
                <span className="font-mono normal-case tracking-normal tabular-nums text-ink-2">
                  4 controls
                </span>
              </div>

              <ol
                aria-label="A document's path through ExportOps"
                className="flex flex-1 flex-col divide-y divide-line"
              >
                {DOC_LIFECYCLE.map((item, i) => {
                  const Icon = item.icon;
                  return (
                    <li
                      key={item.stage}
                      className="flex flex-1 items-start gap-4 px-5 sm:px-6 py-5"
                    >
                      <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft/50 text-[#165144] dark:bg-[#165144]/40 dark:text-[#D2E3AA]">
                        <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] tabular-nums text-ink-3">
                            0{i + 1} · {item.stage}
                          </span>
                          <span className="inline-flex shrink-0 items-center rounded-md border border-line bg-surface-1 px-2.5 py-0.5 font-mono text-[11px] font-medium text-ink-2">
                            {item.spec}
                          </span>
                        </div>
                        <h3 className="text-base/[1.35] font-bold font-display tracking-[-0.01em] text-ink-1">
                          {item.title}
                        </h3>
                        <p className="text-sm text-ink-2 leading-relaxed">{item.desc}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>

            <div className="dark-stage lg:col-span-5 flex flex-col justify-between gap-6 rounded-2xl border border-[#1F4F44] bg-[#0C2621] text-white p-6 sm:p-7">
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#D2E3AA]">
                  Built for Dhaka &amp; Chattogram desks
                </p>
                <h3 className="font-display text-2xl/[1.2] font-bold tracking-[-0.015em] text-white">
                  Made for Bangladesh RMG
                </h3>
              </div>

              <figure className="rounded-xl border border-white/15 bg-[#081C18] overflow-hidden">
                <div className="grid grid-cols-1 divide-y divide-white/10">
                  <div className="px-4 py-3.5 space-y-1">
                    <p className="text-xs text-white/75">On the invoice</p>
                    <p lang="bn" className="font-bengali leading-relaxed text-xl text-white">
                      মেসার্স রহমান অ্যাপারেলস লিঃ
                    </p>
                  </div>
                  <div className="px-4 py-3.5 space-y-1">
                    <p className="flex items-center justify-between text-xs text-white/75">
                      <span>In ExportOps</span>
                      <span className="inline-flex items-center gap-1 font-medium text-[#D2E3AA]">
                        <Languages className="h-3.5 w-3.5" aria-hidden="true" />
                        Identical
                      </span>
                    </p>
                    <p lang="bn" className="font-bengali leading-relaxed text-xl text-white">
                      মেসার্স রহমান অ্যাপারেলস লিঃ
                    </p>
                  </div>
                </div>
                <figcaption className="border-t border-white/10 bg-[#0C2621]/60 px-4 py-2.5 text-[13px] text-white/85 leading-relaxed">
                  <span lang="bn" className="font-bengali">বাংলা</span> is kept exactly as printed,
                  never translated or transliterated.
                </figcaption>
              </figure>

              <ul className="divide-y divide-white/10">
                {RMG_FIT.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.title} className="flex items-start gap-3.5 py-3.5 first:pt-0 last:pb-0">
                      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-[#D2E3AA]">
                        <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                      </span>
                      <div className="space-y-0.5">
                        <p className="text-sm font-semibold text-white">{item.title}</p>
                        <p className="text-[13px] text-white/80 leading-relaxed">{item.body}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Pricing */}
      <section id="pricing" aria-labelledby="pricing-heading" className="py-16 sm:py-24 scroll-mt-20">
        <div className={`${CONTAINER} space-y-10 sm:space-y-12`}>
          <div className="max-w-2xl space-y-3">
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
        className="border-t border-line bg-surface-1 py-16 sm:py-24 scroll-mt-20"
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

      {/* 7. Final call to action: photo-led like the hero, one primary action */}
      <section
        aria-labelledby="final-cta-heading"
        className="dark-stage relative isolate overflow-hidden bg-[#041412] text-white"
      >
        <Image
          src="/images/vessel-telemetry.jpg"
          alt=""
          width={1600}
          height={900}
          sizes="100vw"
          quality={70}
          className="absolute inset-0 h-full w-full object-cover object-[50%_40%]"
        />
        <div aria-hidden="true" className="absolute inset-0 bg-[#041412]/[0.72]" />

        <div className={`relative ${CONTAINER} py-16 sm:py-28 lg:py-32`}>
          <div className="max-w-2xl space-y-5">
            <h2
              id="final-cta-heading"
              className="font-display text-[1.875rem]/[1.14] sm:text-[2.75rem]/[1.1] lg:text-[3rem]/[1.08] font-bold tracking-[-0.02em] text-white text-balance"
            >
              Send your next shipment to the bank with nothing to fix.
            </h2>
            <p className="text-base sm:text-lg text-white/90 leading-relaxed max-w-xl">
              Start a private workspace in two minutes and run your next LC through all 28 checks,
              free for 30 days.
            </p>
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6 pt-2">
              <Link
                href="/signup"
                className="inline-flex w-full sm:w-auto justify-center items-center gap-2 rounded-xl bg-white hover:bg-[#D2E3AA] text-[#165144] font-semibold text-sm h-12 px-6 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D2E3AA] focus-visible:ring-offset-2 focus-visible:ring-offset-[#041412]"
              >
                <span>Start free 30-day pilot</span>
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center justify-center sm:justify-start gap-1.5 min-h-11 text-sm font-medium text-white/90 underline-offset-4 hover:underline hover:text-white"
              >
                <span>Open Demo Workspace</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
