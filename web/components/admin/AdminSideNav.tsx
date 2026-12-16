'use client';

import React from 'react';
import Link from 'next/link';
import { ShieldCheck, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface AdminNavItem {
  id: string;
  /** Keep names to one or two words (paired with an icon). */
  label: string;
  icon: LucideIcon;
  href?: string;
  /** Optional open item count; announced to screen readers as "{openCount} open". */
  openCount?: number;
}

export interface AdminNavGroup {
  id: string;
  heading: string;
  items: readonly AdminNavItem[];
}

export interface AdminSideNavProps {
  /** Two-level navigation hierarchy: group headings and flat items. */
  groups: readonly AdminNavGroup[];
  activeId: string;
  onSelect?: (id: string) => void;
  brandTitle?: string;
  brandHref?: string;
  footer?: React.ReactNode;
  className?: string;
}

/**
 * Pinned 224px desktop left side navigation for Admin screens:
 * - Logo + "Admin" header
 * - <nav aria-label="Main menu"> with strictly two levels (headings + items)
 * - Every item renders an icon alongside a 1-2 word text label
 * - Active item carries background, bold text, a left accent line, and aria-current="page"
 * - Open counts expose the accessible text "{n} open" (e.g. "3 open")
 */
export default function AdminSideNav({
  groups,
  activeId,
  onSelect,
  brandTitle = 'Admin',
  brandHref = '/admin',
  footer,
  className,
}: AdminSideNavProps) {
  return (
    <aside
      data-testid="admin-side-nav"
      className={cn(
        'w-[224px] shrink-0 border-r border-line bg-surface-1 flex flex-col sticky top-0 h-screen print:hidden',
        className,
      )}
    >
      {/* Top logo + Admin name */}
      <div className="h-14 px-4 border-b border-line flex items-center gap-2.5 shrink-0">
        <Link
          href={brandHref}
          className="inline-flex items-center gap-2.5 min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165144]/40 dark:focus-visible:ring-[#41B784]/45 rounded-lg"
        >
          <span
            aria-hidden="true"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#165144] text-[#D2E3AA]"
          >
            <ShieldCheck className="w-4 h-4" />
          </span>
          <span className="font-display text-sm font-bold tracking-tight text-ink-1 truncate">
            {brandTitle}
          </span>
        </Link>
      </div>

      {/* Main menu — strictly two levels: headings + items */}
      <nav
        aria-label="Main menu"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-6"
      >
        {groups.map((group) => {
          const headingId = `admin-nav-group-${group.id}`;
          return (
            <div key={group.id} role="group" aria-labelledby={headingId}>
              <h2
                id={headingId}
                className="px-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-3"
              >
                {group.heading}
              </h2>
              <ul className="mt-1.5 space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isCurrent = item.id === activeId;
                  const showCount = typeof item.openCount === 'number' && item.openCount > 0;

                  const sharedClassName = cn(
                    'relative group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165144]/40 dark:focus-visible:ring-[#41B784]/45',
                    isCurrent
                      ? 'bg-[#165144]/10 dark:bg-[#41B784]/15 font-bold text-[#165144] dark:text-[#41B784] before:content-[""] before:absolute before:inset-y-1.5 before:left-0 before:w-[3px] before:rounded-r-full before:bg-[#165144] dark:before:bg-[#41B784]'
                      : 'font-medium text-ink-2 hover:bg-surface-2 hover:text-ink-1',
                  );

                  const inner = (
                    <>
                      <Icon
                        aria-hidden="true"
                        className={cn(
                          'w-4 h-4 shrink-0',
                          isCurrent
                            ? 'text-[#165144] dark:text-[#41B784]'
                            : 'text-ink-3 group-hover:text-ink-1',
                        )}
                      />
                      <span className="truncate">{item.label}</span>
                      {showCount && (
                        <span
                          data-testid={`admin-nav-count-${item.id}`}
                          className="ml-auto inline-flex min-w-[22px] h-5 items-center justify-center rounded-full bg-[#165144] dark:bg-[#41B784] px-1.5 font-mono text-[11px] font-semibold tabular-nums text-white dark:text-[#0B1612]"
                        >
                          {item.openCount}
                          <span className="sr-only"> open</span>
                        </span>
                      )}
                    </>
                  );

                  return (
                    <li key={item.id}>
                      {item.href ? (
                        <Link
                          href={item.href}
                          aria-current={isCurrent ? 'page' : undefined}
                          onClick={(e) => {
                            if (onSelect) {
                              e.preventDefault();
                              onSelect(item.id);
                            }
                          }}
                          className={sharedClassName}
                        >
                          {inner}
                        </Link>
                      ) : (
                        <button
                          type="button"
                          aria-current={isCurrent ? 'page' : undefined}
                          onClick={() => onSelect?.(item.id)}
                          className={cn(sharedClassName, 'text-left')}
                        >
                          {inner}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      {footer && (
        <div className="border-t border-line p-3 shrink-0">
          {footer}
        </div>
      )}
    </aside>
  );
}
