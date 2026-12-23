import * as React from 'react';
import type { LucideIcon } from 'lucide-react';
import { AlertOctagon, AlertTriangle, CheckCircle2, Info, RotateCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { TONE_SOLID, TONE_TEXT, type Tone } from './badge';

export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden="true" className={cn('animate-pulse motion-reduce:animate-none rounded-md bg-line/70', className)} {...props} />;
}

/** A card-shaped loading placeholder with n text lines. */
export function SkeletonCard({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn('space-y-3 rounded-xl border border-line bg-surface-1 p-5', className)} role="status" aria-label="Loading">
      <Skeleton className="h-4 w-1/3" />
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} className={cn('h-3', i === lines - 1 ? 'w-2/3' : 'w-full')} />
      ))}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
  compact,
}: {
  icon?: LucideIcon;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center text-center', compact ? 'px-4 py-8' : 'px-6 py-14', className)}>
      {Icon && (
        <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface-2 text-ink-3">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      )}
      <p className="text-sm font-semibold text-ink-1">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-ink-2">{description}</p>}
      {action && <div className="mt-4 flex flex-wrap items-center justify-center gap-2">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  description = 'We could not load this. Check your connection and try again.',
  onRetry,
  action,
  className,
}: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  onRetry?: () => void;
  /** Extra action shown beside Retry, e.g. a link back to the dashboard. */
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div role="alert" className={cn('flex flex-col items-center px-6 py-12 text-center', className)}>
      <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-err-solid/30 bg-err-solid/10 text-err">
        <AlertOctagon className="h-5 w-5" aria-hidden="true" />
      </span>
      <p className="text-sm font-semibold text-ink-1">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-ink-2">{description}</p>
      {(onRetry || action) && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-line-strong bg-surface-1 px-3.5 text-sm font-medium text-ink-1 hover:bg-surface-2"
            >
              <RotateCw className="h-4 w-4" aria-hidden="true" />
              Retry
            </button>
          )}
          {action}
        </div>
      )}
    </div>
  );
}

const BANNER_ICON: Record<Tone, LucideIcon> = {
  neutral: Info,
  brand: Info,
  info: Info,
  ok: CheckCircle2,
  warn: AlertTriangle,
  err: AlertOctagon,
};

const BANNER_TONE: Record<Tone, string> = {
  neutral: 'border-line bg-surface-2/60',
  brand: 'border-brand/20 bg-brand-soft/30 dark:bg-brand/10',
  info: 'border-info-solid/30 bg-info-solid/10',
  ok: 'border-ok-solid/30 bg-ok-solid/10',
  warn: 'border-warn-solid/45 bg-warn-solid/10',
  err: 'border-err-solid/35 bg-err-solid/10',
};

/** Inline message block. Body text stays ink-colored for contrast; only the icon and title take the tone. */
export function Banner({
  tone = 'info',
  title,
  children,
  action,
  icon,
  className,
}: {
  tone?: Tone;
  title?: React.ReactNode;
  children?: React.ReactNode;
  action?: React.ReactNode;
  icon?: LucideIcon;
  className?: string;
}) {
  const Icon = icon ?? BANNER_ICON[tone];
  return (
    <div
      role={tone === 'err' ? 'alert' : 'status'}
      className={cn('flex flex-col gap-3 rounded-xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between', BANNER_TONE[tone], className)}
    >
      <div className="flex min-w-0 items-start gap-2.5">
        <Icon aria-hidden="true" className={cn('mt-0.5 h-4 w-4 shrink-0', TONE_TEXT[tone])} />
        <div className="min-w-0 text-sm">
          {title && <p className="font-semibold text-ink-1">{title}</p>}
          {children && <div className={cn('text-ink-2', title && 'mt-0.5')}>{children}</div>}
        </div>
      </div>
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </div>
  );
}

/**
 * Horizontal meter. `marker` draws a thin tick (e.g. base LC amount when the scale includes tolerance).
 * Solid colours only: no gradients.
 */
export function ProgressBar({
  value,
  max,
  tone = 'brand',
  marker,
  label,
  className,
  size = 'md',
}: {
  value: number;
  max: number;
  tone?: Tone;
  marker?: number;
  label?: string;
  className?: string;
  size?: 'sm' | 'md';
}) {
  const safeMax = max > 0 ? max : 1;
  const pct = Math.min(100, Math.max(0, (value / safeMax) * 100));
  const markerPct = marker !== undefined ? Math.min(100, Math.max(0, (marker / safeMax) * 100)) : null;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn('relative w-full overflow-hidden rounded-full bg-surface-2', size === 'sm' ? 'h-1.5' : 'h-2', className)}
    >
      <div className={cn('h-full rounded-full transition-[width] duration-500', TONE_SOLID[tone])} style={{ width: `${pct}%` }} />
      {markerPct !== null && (
        <span aria-hidden="true" className="absolute inset-y-0 w-0.5 bg-ink-1/60" style={{ left: `calc(${markerPct}% - 1px)` }} />
      )}
    </div>
  );
}

export function Kbd({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <kbd className={cn('inline-flex h-5 items-center rounded border border-line bg-surface-2 px-1.5 font-mono text-[10px] text-ink-3', className)}>
      {children}
    </kbd>
  );
}
