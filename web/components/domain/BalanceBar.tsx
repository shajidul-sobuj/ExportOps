import React from 'react';

export default function BalanceBar({
  used,
  limit,
  toleranceLimit,
  label,
  showPercent = true,
  unlimited = false,
}: {
  used: number;
  limit: number;
  toleranceLimit?: number;
  label?: string;
  showPercent?: boolean;
  unlimited?: boolean;
}) {
  const maxScale = Math.max(toleranceLimit ?? limit, used, 1);
  const usedPct = unlimited ? (used > 0 ? 18 : 0) : Math.min(100, Math.max(0, (used / maxScale) * 100));
  const displayPct = limit > 0 ? Math.round((used / limit) * 100) : 0;
  const baseLimitPct =
    !unlimited && toleranceLimit && toleranceLimit > limit ? (limit / maxScale) * 100 : null;

  const isOverTolerance =
    !unlimited && (toleranceLimit !== undefined ? used > toleranceLimit : used > limit);
  const isOverBase = !unlimited && used > limit;
  const isNearLimit = !unlimited && limit > 0 && used / limit >= 0.9;

  const barColor = isOverTolerance
    ? 'bg-[#DD5555]'
    : isOverBase || isNearLimit
      ? 'bg-[#EFC352]'
      : 'bg-[#165144] dark:bg-[#41B784]';

  const pctBadgeTone = isOverTolerance
    ? 'text-[#b83232] dark:text-[#FCA5A5] bg-[#DD5555]/10 border-[#DD5555]/25'
    : isOverBase || isNearLimit
      ? 'text-amber-900 dark:text-[#EFC352] bg-[#EFC352]/15 border-[#EFC352]/35'
      : 'text-[#165144] dark:text-[#41B784] bg-[#165144]/10 dark:bg-[#41B784]/12 border-[#165144]/20 dark:border-[#41B784]/25';

  return (
    <div className="space-y-2">
      {(label || showPercent) && (
        <div className="flex items-center justify-between gap-2 text-xs">
          {label ? <span className="text-ink-2 font-medium truncate">{label}</span> : <span />}
          {showPercent && (
            <span
              className={`shrink-0 px-1.5 py-0.5 rounded border text-[10px] font-mono tabular-nums font-semibold ${pctBadgeTone}`}
            >
              {unlimited ? 'Unlimited' : `${displayPct}%`}
            </span>
          )}
        </div>
      )}
      <div
        role="progressbar"
        aria-valuenow={unlimited ? 0 : Math.min(100, displayPct)}
        aria-valuemin={0}
        aria-valuemax={100}
        className="relative h-2.5 w-full rounded-full bg-surface-2/90 overflow-hidden border border-line"
      >
        <div
          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
          style={{ width: `${usedPct}%` }}
        />
        {baseLimitPct !== null && (
          <div
            title="Base LC amount (before tolerance)"
            className="absolute top-0 bottom-0 w-0.5 bg-ink-1/70"
            style={{ left: `${baseLimitPct}%` }}
          />
        )}
      </div>
    </div>
  );
}
