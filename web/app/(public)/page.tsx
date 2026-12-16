import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Database,
  KeyRound,
  Lock,
  Trash2,
} from 'lucide-react';
import MinimalShowcase from '@/components/public/MinimalShowcase';
import FaqAccordion from '@/components/public/FaqAccordion';
import VideoHero from '@/components/public/landing/VideoHero';
import HeroCheckConsole from '@/components/public/landing/HeroCheckConsole';
import WorkflowSteps from '@/components/public/landing/WorkflowSteps';
import RuleTicker from '@/components/public/landing/RuleTicker';
import BangladeshBento from '@/components/public/landing/BangladeshBento';
import CountUp from '@/components/public/landing/CountUp';
import BeforeAfterBand from '@/components/public/landing/BeforeAfterBand';
import PricingTeaser from '@/components/public/landing/PricingTeaser';
import ScrollFreightJourney from '@/components/public/landing/ScrollFreightJourney';
import { LANDING_FAQS, buildFaqJsonLd } from '@/lib/faq-data';
import { SITE_CONFIG } from '@/lib/site-config';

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

const EYEBROW = 'text-xs font-semibold uppercase tracking-widest text-[#165144] dark:text-[#41B784]';
const H2 = 'text-3xl sm:text-4xl font-bold font-display tracking-tight text-ink-1';

export default function LandingPage() {
  return (
    <div className="bg-app text-ink-1">
      {/* 1. Full-width silent looping background video hero + separate intro-video dialog */}
      <VideoHero />

      {/* 2. Next-section heading peeks into the bottom of the first desktop screen */}
      <section
        aria-label="Live compliance preview"
        className="border-b border-line bg-surface-1 pt-10 sm:pt-14 pb-16 sm:pb-24"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl space-y-2.5">
            <p className={EYEBROW}>Live compliance preview</p>
            <h2 className={H2}>Watch 28 deterministic rules check a shipment before submission.</h2>
            <p className="text-sm sm:text-base text-ink-2 leading-relaxed">
              Sample shipment preview: five documents are read, a quantity mismatch is flagged side
              by side, and the A4 Bank Pack turns ready once fixed.
            </p>
          </div>

          <HeroCheckConsole />

          <dl
            aria-label="ExportOps in numbers"
            className="pt-6 border-t border-line grid grid-cols-2 lg:grid-cols-4 gap-y-8 gap-x-6"
          >
            {STATS.map((s) => (
              <div
                key={s.label}
                className="text-center lg:text-left lg:border-l lg:border-line lg:pl-6 first:lg:border-l-0 first:lg:pl-0"
              >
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
        </div>
      </section>

      {/* 2b. 3-Act Freight-to-Vessel Scroll Journey */}
      <ScrollFreightJourney />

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

      {/* 4b. Before vs after */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-20 sm:pb-28 space-y-10">
        <div className="reveal-on-scroll max-w-2xl space-y-3">
          <p className={EYEBROW}>Before and after</p>
          <h2 className={H2}>Before and after ExportOps.</h2>
        </div>
        <BeforeAfterBand />
      </section>

      {/* 5. The rule catalogue in motion */}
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

      {/* 6. Interactive preview */}
      <section id="platform" className="py-20 sm:py-28">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="reveal-on-scroll text-center max-w-2xl mx-auto space-y-3">
            <p className={EYEBROW}>Interactive preview</p>
            <h2 className={H2}>Try it right here, no account needed.</h2>
          </div>
          <MinimalShowcase />
        </div>
      </section>

      {/* 7. Made for Bangladesh */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 space-y-12">
        <div className="reveal-on-scroll max-w-2xl space-y-3">
          <p className={EYEBROW}>Made for Bangladesh RMG</p>
          <h2 className={H2}>Built around how garment exports really work here.</h2>
        </div>
        <BangladeshBento />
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

      {/* 9. Three-plan comparison pricing section */}
      <section
        id="pricing"
        aria-labelledby="pricing-heading"
        className="border-t border-line bg-surface-1 py-20 sm:py-24 scroll-mt-20"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl space-y-2.5">
            <p className={EYEBROW}>Pricing</p>
            <h2 id="pricing-heading" className={H2}>
              Start free for 30 days. Scale when ready.
            </h2>
            <p className="text-sm sm:text-base text-ink-2 leading-relaxed">
              Three transparent B2B plans for Bangladesh RMG export teams, with identical compliance
              rules and clear monthly limits.
            </p>
          </div>

          <PricingTeaser />
        </div>
      </section>

      {/* 10. FAQ */}
      <section
        id="faq"
        aria-labelledby="faq-heading"
        className="border-t border-line py-20 sm:py-24 scroll-mt-20"
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(buildFaqJsonLd(LANDING_FAQS)).replace(/</g, '\\u003c'),
          }}
        />
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <FaqAccordion
            items={LANDING_FAQS}
            supportEmail={SITE_CONFIG.supportEmail ?? undefined}
          />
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
