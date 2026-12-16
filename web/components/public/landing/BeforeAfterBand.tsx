import { Check, Minus } from 'lucide-react';

const BEFORE = [
  'Bank discrepancies found late, at the counter',
  'LC balances and tolerance calculated by hand',
  'UD and LC expiry dates missed',
  'WhatsApp photo scans nobody can search',
];

const AFTER = [
  '28 deterministic checks before submission',
  'Live LC and bond balance bars',
  '09:00 Dhaka deadline alerts',
  'Side-by-side Review Studio with highlighted bounding boxes',
];

/** Calm two-column comparison. No metrics beyond the real rule count and digest time. */
export default function BeforeAfterBand() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div className="reveal-on-scroll rounded-2xl border border-line bg-surface-1 p-6 sm:p-7 space-y-5">
        <h3 className="text-base font-bold text-ink-2">Manual spreadsheets &amp; WhatsApp</h3>
        <ul className="space-y-3">
          {BEFORE.map((item) => (
            <li key={item} className="flex items-start gap-3 text-sm text-ink-2 leading-relaxed">
              <Minus className="w-4 h-4 mt-0.5 text-ink-3 shrink-0" aria-hidden="true" />
              <span className="tabular-nums">{item}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="reveal-on-scroll rounded-2xl border border-[#165144]/40 dark:border-[#41B784]/40 bg-canvas p-6 sm:p-7 space-y-5">
        <h3 className="text-base font-bold text-ink-1">With ExportOps</h3>
        <ul className="space-y-3">
          {AFTER.map((item) => (
            <li key={item} className="flex items-start gap-3 text-sm text-ink-1 leading-relaxed">
              <Check className="w-4 h-4 mt-0.5 text-[#165144] dark:text-[#41B784] shrink-0" aria-hidden="true" />
              <span className="tabular-nums">{item}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
