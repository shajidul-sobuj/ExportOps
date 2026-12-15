'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface FilterChipOption<T extends string> {
  value: T;
  label: string;
  count?: number;
}

/** Row of toggle chips with counts, used above list tables (shipments, documents). */
export function FilterChips<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: FilterChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div className={cn('-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-0.5', className)} role="group" aria-label={label}>
      {options.map((o) => {
        const active = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className={cn(
              'inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40',
              active ? 'border-brand bg-brand text-brand-fg' : 'border-line bg-surface-1 text-ink-2 hover:bg-surface-2 hover:text-ink-1'
            )}
          >
            {o.label}
            {o.count !== undefined && <span className={cn('tabular-nums', active ? 'opacity-80' : 'text-ink-3')}>{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
