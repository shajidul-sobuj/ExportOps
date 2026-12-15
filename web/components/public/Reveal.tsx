import React from 'react';
import { cn } from '@/lib/utils';

/**
 * Section wrapper for the public pages. Content is always visible: no scroll-triggered hiding, so
 * it shows without JavaScript, in print and in full-page captures. A short fade plays on load
 * (disabled under prefers-reduced-motion by globals.css).
 */
export default function Reveal({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
  /** Kept for call-site compatibility; no longer used. */
  delayMs?: number;
  y?: number;
}) {
  return <div className={cn('animate-fade-in', className)}>{children}</div>;
}
