import * as React from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export type Tone = 'neutral' | 'brand' | 'ok' | 'warn' | 'err' | 'info';

export const TONE_SOFT: Record<Tone, string> = {
  neutral: 'bg-surface-2 text-ink-2 border-line-strong',
  brand: 'bg-brand-soft/40 text-brand border-brand/20 dark:bg-brand/15 dark:border-brand/30',
  ok: 'bg-ok-solid/15 text-ok border-ok-solid/30',
  warn: 'bg-warn-solid/15 text-warn border-warn-solid/40',
  err: 'bg-err-solid/10 text-err border-err-solid/30',
  info: 'bg-info-solid/10 text-info border-info-solid/30',
};

export const TONE_TEXT: Record<Tone, string> = {
  neutral: 'text-ink-2',
  brand: 'text-brand',
  ok: 'text-ok',
  warn: 'text-warn',
  err: 'text-err',
  info: 'text-info',
};

export const TONE_SOLID: Record<Tone, string> = {
  neutral: 'bg-ink-3',
  brand: 'bg-brand',
  ok: 'bg-ok-solid',
  warn: 'bg-warn-solid',
  err: 'bg-err-solid',
  info: 'bg-info-solid',
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: Tone;
  icon?: LucideIcon;
  /** Show a small coloured dot instead of an icon. */
  dot?: boolean;
  spin?: boolean;
  size?: 'sm' | 'md';
}

export function Badge({ tone = 'neutral', icon: Icon, dot, spin, size = 'md', className, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border font-medium whitespace-nowrap',
        size === 'sm' ? 'h-5 px-1.5 text-[11px]' : 'h-6 px-2 text-xs',
        TONE_SOFT[tone],
        className
      )}
      {...props}
    >
      {dot && <span aria-hidden="true" className={cn('h-1.5 w-1.5 rounded-full', TONE_SOLID[tone])} />}
      {Icon && <Icon aria-hidden="true" className={cn('h-3 w-3 shrink-0', spin && 'animate-spin')} />}
      {children}
    </span>
  );
}

/** A small round dot used as a status signal next to text (never the only signal). */
export function Dot({ tone = 'neutral', className }: { tone?: Tone; className?: string }) {
  return <span aria-hidden="true" className={cn('inline-block h-2 w-2 shrink-0 rounded-full', TONE_SOLID[tone], className)} />;
}
