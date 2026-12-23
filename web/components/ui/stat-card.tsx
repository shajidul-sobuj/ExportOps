import * as React from 'react';
import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { TONE_TEXT, type Tone } from './badge';

export interface StatCardProps {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: LucideIcon;
  /** Tone applies only when the value needs attention; leave neutral when it is zero/fine. */
  tone?: Tone;
  href?: string;
  className?: string;
}

export function StatCard({ label, value, hint, icon: Icon, tone = 'neutral', href, className }: StatCardProps) {
  const attention = tone !== 'neutral';
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className="flex min-w-0 items-start gap-1.5 text-xs font-medium leading-snug text-ink-2">
          {Icon && <Icon aria-hidden="true" className={cn('mt-0.5 h-3.5 w-3.5 shrink-0', attention ? TONE_TEXT[tone] : 'text-ink-3')} />}
          <span className="line-clamp-2 break-words">{label}</span>
        </span>
        {href && <ChevronRight aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5" />}
      </div>
      <div className={cn('mt-2 font-display text-2xl font-bold tabular-nums leading-none', attention ? TONE_TEXT[tone] : 'text-ink-1')}>
        {value}
      </div>
      {hint && <div className="mt-1.5 truncate text-xs text-ink-3">{hint}</div>}
    </>
  );
  const classes = cn(
    'group block rounded-xl border bg-surface-1 p-4 transition-colors',
    attention && tone === 'err' ? 'border-err-solid/35' : attention && tone === 'warn' ? 'border-warn-solid/50' : 'border-line',
    href && 'hover:border-line-strong hover:bg-surface-2/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40',
    className
  );
  return href ? (
    <Link href={href} className={classes}>
      {body}
    </Link>
  ) : (
    <div className={classes}>{body}</div>
  );
}
