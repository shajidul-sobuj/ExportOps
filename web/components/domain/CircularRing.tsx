import React from 'react';

export default function CircularRing({
  percent,
  centerText,
  subText,
  tone = 'ok',
  size = 84,
}: {
  percent: number;
  centerText: string;
  subText?: string;
  tone?: 'ok' | 'warn' | 'err' | 'forest' | 'sage';
  size?: number;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = 36;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - clamped / 100);
  const stroke =
    tone === 'err'
      ? '#DD5555'
      : tone === 'warn'
        ? '#EFC352'
        : tone === 'forest'
          ? '#165144'
          : tone === 'sage'
            ? '#D2E3AA'
            : '#41B784';

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 92 92" className="w-full h-full -rotate-90" aria-hidden="true">
        <circle
          cx="46"
          cy="46"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="7"
          className="text-line"
        />
        <circle
          cx="46"
          cy="46"
          r={r}
          fill="none"
          stroke={stroke}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={dashOffset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-tight">
        <span className="font-mono text-sm font-bold text-ink-1">{centerText}</span>
        {subText && <span className="text-[10px] text-ink-3">{subText}</span>}
      </div>
    </div>
  );
}
