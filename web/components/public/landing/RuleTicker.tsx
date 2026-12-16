import React from 'react';
import Link from 'next/link';
import { RULE_TITLES } from '@/lib/discrepancies/rule-help';

const ENTRIES = Object.entries(RULE_TITLES);
const HALF = Math.ceil(ENTRIES.length / 2);
const ROWS = [ENTRIES.slice(0, HALF), ENTRIES.slice(HALF)];

/**
 * Two slow, opposite-running rows of the 28 rule names. The first copy of each row is the
 * accessible list; the duplicate that makes the loop seamless is hidden from assistive tech.
 * Pauses on hover/focus and stops under reduced motion.
 */
export default function RuleTicker() {
  return (
    <div className="marquee-group space-y-3 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
      {ROWS.map((row, r) => (
        <div
          key={r}
          className={`flex w-max gap-3 ${r === 0 ? 'animate-marquee' : 'animate-marquee-reverse'}`}
        >
          {[0, 1].map((copy) => (
            <ul
              key={copy}
              aria-hidden={copy === 1 ? true : undefined}
              aria-label={copy === 0 ? `Rules ${row[0][0]} to ${row[row.length - 1][0]}` : undefined}
              className="flex shrink-0 gap-3"
            >
              {row.map(([id, title]) => (
                <li key={id}>
                  <Link
                    href="/help#rules"
                    tabIndex={copy === 1 ? -1 : undefined}
                    className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-line bg-surface-1 px-3.5 py-2 text-xs text-ink-2 transition-colors hover:border-line-strong hover:text-ink-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  >
                    <span className="font-mono font-semibold text-brand">{id}</span>{' '}
                    <span>{title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ))}
        </div>
      ))}
    </div>
  );
}
