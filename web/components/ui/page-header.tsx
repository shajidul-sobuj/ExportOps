import * as React from 'react';
import { cn } from '@/lib/utils';

export interface PageHeaderProps {
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Small line above the title, e.g. breadcrumbs. */
  eyebrow?: React.ReactNode;
  /** Chips / metadata shown under the title. */
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

/** The single h1 of a workspace page. One primary action at most in `actions`. */
export function PageHeader({ title, description, eyebrow, meta, actions, className }: PageHeaderProps) {
  return (
    <div className={cn('flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="min-w-0 space-y-1">
        {eyebrow && <div className="text-xs text-ink-3">{eyebrow}</div>}
        <h1 className="font-display text-2xl font-bold leading-tight tracking-[-0.025em] text-ink-1 break-words">{title}</h1>
        {description && <p className="max-w-2xl text-sm leading-relaxed text-ink-2">{description}</p>}
        {meta && <div className="flex flex-wrap items-center gap-2 pt-1">{meta}</div>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
