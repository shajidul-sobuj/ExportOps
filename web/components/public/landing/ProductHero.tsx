import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import HeroCheckConsole from '@/components/public/landing/HeroCheckConsole';
import { RULE_COUNT, RULE_RANGE } from '@/lib/discrepancies/rule-catalogue';

const FACTS: Array<{ label: string; value: React.ReactNode }> = [
  { label: 'Documents cross-checked', value: <span className="tabular-nums">5 documents</span> },
  { label: 'Deterministic rules', value: <span className="tabular-nums">{RULE_COUNT} rules · {RULE_RANGE}</span> },
  {
    label: 'Languages read',
    value: (
      <>
        English + <span lang="bn" className="font-bengali leading-relaxed">বাংলা</span>
      </>
    ),
  },
  { label: 'Deadline alerts', value: <span className="tabular-nums">09:00 Asia/Dhaka alerts</span> },
];

/** Theme-aware product hero: value, two CTAs, real facts, then the live check preview. */
export default function ProductHero() {
  return (
    <section aria-labelledby="hero-heading" className="border-b border-line bg-canvas">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 lg:pt-14">
        <div className="max-w-4xl space-y-4 sm:space-y-5">
          <p className="text-sm font-semibold text-[#165144] dark:text-[#41B784]">
            For Bangladesh RMG export teams
          </p>
          <h1
            id="hero-heading"
            className="font-display text-[2rem]/[1.1] sm:text-5xl/[1.07] lg:text-[3.75rem]/[1.05] font-bold tracking-[-0.025em] text-ink-1 text-balance"
          >
            Catch LC &amp; document errors before the bank does.
          </h1>
          <p className="text-base/[1.6] sm:text-[1.125rem]/[1.6] text-ink-2 max-w-2xl">
            Cross-check your Commercial Invoice, Packing List, LC, B/L and UD against each other, in
            English or <span lang="bn" className="font-bengali leading-relaxed">বাংলা</span>, before
            you submit.
          </p>
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 pt-1">
            <Link
              href="/signup"
              className="inline-flex w-full sm:w-auto justify-center items-center gap-2 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0B1612] font-semibold text-sm min-h-12 px-6 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165144] dark:focus-visible:ring-[#41B784] focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
            >
              <span>Start free 30-day pilot</span>
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              href="/login?demo=1"
              className="inline-flex w-full sm:w-auto justify-center items-center rounded-xl border border-line-strong text-ink-1 hover:bg-surface-1 font-medium text-sm min-h-12 px-6 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165144] dark:focus-visible:ring-[#41B784] focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
            >
              Open demo workspace
            </Link>
          </div>
        </div>

        <dl className="mt-8 sm:mt-10 grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-4 border-t border-line pt-5">
          {FACTS.map((f) => (
            <div key={f.label} className="space-y-0.5">
              <dt className="text-xs text-ink-3">{f.label}</dt>
              <dd className="text-sm font-semibold text-ink-1">{f.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      {/* Console sits over a faint surface-1 band that starts halfway down it. */}
      <div className="relative mt-8 sm:mt-10">
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/2 bg-surface-1" />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-10 sm:pb-14">
          <HeroCheckConsole />
        </div>
      </div>
    </section>
  );
}
