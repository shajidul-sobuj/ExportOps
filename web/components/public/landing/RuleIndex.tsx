import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { RULE_TITLES } from '@/lib/discrepancies/rule-help';
import { RULE_COUNT } from '@/lib/discrepancies/rule-catalogue';

type Group = { name: string; ids: string[] };

/** Mirrors the worker/app/rules modules, packed into three columns of similar height (12 · 4+5 · 5+2). */
const COLUMNS: Group[][] = [
  [{ name: 'LC terms', ids: [...Array.from({ length: 11 }, (_, i) => i + 1), 23].map(id) }],
  [
    { name: 'Invoice ↔ packing list', ids: [12, 13, 14, 15].map(id) },
    { name: 'Arithmetic & totals', ids: [16, 17, 18, 19, 20].map(id) },
  ],
  [
    { name: 'B/L & UD', ids: [24, 25, 26, 27, 28].map(id) },
    { name: 'Completeness & dates', ids: [21, 22].map(id) },
  ],
];

function id(n: number) {
  return `R${String(n).padStart(2, '0')}`;
}

export default function RuleIndex({ h2, lead }: { h2: string; lead: string }) {
  return (
    <div className="space-y-10 sm:space-y-12">
      <div className="max-w-2xl space-y-3">
        <h2 id="rules-heading" className={h2}>
          {RULE_COUNT} rules. The same answer every time.
        </h2>
        <p className={lead}>
          Every rule is deterministic, with no AI judgement. Each finding names the reason and the fix,
          so your team can correct the document instead of arguing with a score.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-8">
        {COLUMNS.map((col) => (
          <div key={col[0].name} className="min-w-0 space-y-8">
            {col.map((g) => (
              <div key={g.name} role="group" aria-label={g.name} className="min-w-0">
                <div className="flex items-baseline justify-between gap-3 border-b border-line-strong pb-2">
                  <h3 className="font-display text-base font-bold tracking-[-0.01em] text-ink-1">{g.name}</h3>
                  <span className="font-mono text-xs tabular-nums text-ink-3">{g.ids.length} rules</span>
                </div>
                <ul className="divide-y divide-line">
                  {g.ids.map((rid) => (
                    <li key={rid}>
                      <Link
                        href={`/help#${rid}`}
                        className="group flex min-h-11 items-center gap-3 py-2 text-sm text-ink-1 hover:text-[#165144] dark:hover:text-[#41B784] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165144] dark:focus-visible:ring-[#41B784] focus-visible:ring-offset-2 focus-visible:ring-offset-canvas rounded-sm"
                      >
                        <span className="w-9 shrink-0 font-mono text-xs font-semibold tabular-nums text-ink-3">
                          {rid}
                        </span>
                        <span className="min-w-0">{RULE_TITLES[rid]}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ))}
      </div>

      <div className="flex min-h-11 items-center border-t border-line pt-4">
        <Link
          href="/help#rules"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[#165144] dark:text-[#41B784] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165144] dark:focus-visible:ring-[#41B784] rounded-sm"
        >
          <span>Read why each rule exists</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
