import React from 'react';

export default function BalanceBar({
  used,
  limit,
  toleranceLimit,
  label,
}: {
  used: number;
  limit: number;
  toleranceLimit?: number;
  label?: string;
}) {
  const maxScale = Math.max(toleranceLimit ?? limit, used, 1);
  const usedPct = Math.min(100, (used / maxScale) * 100);
  const baseLimitPct = toleranceLimit && toleranceLimit > limit ? (limit / maxScale) * 100 : null;

  const isOverTolerance = toleranceLimit !== undefined ? used > toleranceLimit : used > limit;
  const isOverBase = used > limit;

  const barColor = isOverTolerance
    ? 'bg-rose-500'
    : isOverBase || (limit > 0 && used / limit >= 0.9)
      ? 'bg-amber-400'
      : 'bg-emerald-500';

  return (
    <div className="space-y-1.5">
      {label && <div className="text-xs text-ink-3">{label}</div>}
      <div className="relative h-2.5 w-full rounded-full bg-surface-2 overflow-hidden border border-line">
        <div
          className={`h-full rounded-full transition-all ${barColor}`}
          style={{ width: `${usedPct}%` }}
        />
        {baseLimitPct !== null && (
          <div
            title="Base LC amount (before tolerance)"
            className="absolute top-0 bottom-0 w-0.5 bg-white/60"
            style={{ left: `${baseLimitPct}%` }}
          />
        )}
      </div>
    </div>
  );
}
