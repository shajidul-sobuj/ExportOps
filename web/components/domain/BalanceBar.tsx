import React from 'react';

export default function BalanceBar({
  used,
  limit,
  toleranceLimit,
  label,
  showPercent = true,
}: {
  used: number;
  limit: number;
  toleranceLimit?: number;
  label?: string;
  showPercent?: boolean;
}) {
  const maxScale = Math.max(toleranceLimit ?? limit, used, 1);
  const usedPct = Math.min(100, Math.max(0, (used / maxScale) * 100));
  const displayPct = limit > 0 ? Math.round((used / limit) * 100) : 0;
  const baseLimitPct =
    toleranceLimit && toleranceLimit > limit ? (limit / maxScale) * 100 : null;

  const isOverTolerance =
    toleranceLimit !== undefined ? used > toleranceLimit : used > limit;
  const isOverBase = used > limit;
  const isNearLimit = limit > 0 && used / limit >= 0.9;

  const barColor = isOverTolerance
    ? 'bg-gradient-to-r from-rose-500 to-rose-400'
    : isOverBase || isNearLimit
      ? 'bg-gradient-to-r from-amber-500 to-amber-400'
      : 'bg-gradient-to-r from-emerald-500 to-teal-400';

  const pctBadgeTone = isOverTolerance
    ? 'text-rose-300 bg-rose-500/15 border-rose-500/30'
    : isOverBase || isNearLimit
      ? 'text-amber-300 bg-amber-500/15 border-amber-500/30'
      : 'text-emerald-300 bg-emerald-500/10 border-emerald-500/25';

  return (
    <div className="space-y-2">
      {(label || showPercent) && (
        <div className="flex items-center justify-between gap-2 text-xs">
          {label ? <span className="text-ink-2 font-medium truncate">{label}</span> : <span />}
          {showPercent && (
            <span
              className={`shrink-0 px-1.5 py-0.5 rounded border text-[10px] font-mono font-semibold ${pctBadgeTone}`}
            >
              {displayPct}%
            </span>
          )}
        </div>
      )}
      <div
        role="progressbar"
        aria-valuenow={Math.min(100, displayPct)}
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
            className="absolute top-0 bottom-0 w-0.5 bg-white/80 shadow-[0_0_6px_rgba(255,255,255,0.6)]"
            style={{ left: `${baseLimitPct}%` }}
          />
        )}
      </div>
    </div>
  );
}
