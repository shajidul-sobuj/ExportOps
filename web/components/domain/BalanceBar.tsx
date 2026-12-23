'use client';

import React from 'react';
import { ProgressBar } from '@/components/ui/feedback';
import { TONE_TEXT } from '@/components/ui/badge';
import { balanceTone } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/components/domain/LanguageContext';

/**
 * The one balance bar used for LC amounts, UD / bond quantities and plan quotas.
 * With a tolerance ceiling the track spans up to that ceiling and a marker shows the base limit.
 */
export default function BalanceBar({
  used,
  limit,
  toleranceLimit,
  label,
  detail,
  showPercent = true,
  unlimited = false,
  size = 'md',
  className,
}: {
  used: number;
  limit: number;
  toleranceLimit?: number;
  label?: React.ReactNode;
  detail?: React.ReactNode;
  showPercent?: boolean;
  unlimited?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}) {
  const { t } = useLanguage();
  const hasTolerance = !unlimited && toleranceLimit !== undefined && toleranceLimit > limit;
  const scale = unlimited ? Math.max(used, 1) * 5 : Math.max(hasTolerance ? toleranceLimit : limit, used, 1);
  const pct = limit > 0 ? Math.round((used / limit) * 100) : 0;
  const tone = unlimited ? 'brand' : balanceTone(used, limit, toleranceLimit);

  return (
    <div className={cn('space-y-1.5', className)}>
      {(label || showPercent) && (
        <div className="flex items-baseline justify-between gap-2 text-sm">
          {label ? <span className="min-w-0 truncate text-ink-2">{label}</span> : <span />}
          {showPercent && (
            <span className={cn('shrink-0 text-xs font-semibold tabular-nums', tone === 'brand' ? 'text-ink-2' : TONE_TEXT[tone])}>
              {unlimited ? t('balance.unlimited') : t('balance.used_pct', { pct })}
            </span>
          )}
        </div>
      )}
      <ProgressBar
        value={used}
        max={scale}
        tone={tone}
        marker={hasTolerance ? limit : undefined}
        size={size}
        label={typeof label === 'string' ? label : t('bonds.col_balance')}
      />
      {detail && <div className="text-xs tabular-nums text-ink-3">{detail}</div>}
    </div>
  );
}
