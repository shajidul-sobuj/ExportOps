'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowUpRight,
  BookOpen,
  CreditCard,
  LayoutDashboard,
  LogIn,
  Menu,
  MonitorPlay,
  Workflow,
  ShieldCheck,
  X,
} from 'lucide-react';
import BrandLogo from '@/components/domain/BrandLogo';
import ThemeToggle from '@/components/domain/ThemeToggle';

const NAV_LINKS = [
  { href: '/#how-it-works', label: 'How it works', icon: Workflow },
  { href: '/#platform', label: 'Platform', icon: MonitorPlay },
  { href: '/#security', label: 'Security', icon: ShieldCheck },
  { href: '/pricing', label: 'Pricing', icon: CreditCard },
  { href: '/help', label: 'Help', icon: BookOpen },
];

export interface PublicHeaderProps {
  isAuthenticated?: boolean;
  dashboardHref?: string;
  isPlatformAdmin?: boolean;
  userEmail?: string;
}

export default function PublicHeader({
  isAuthenticated = false,
  dashboardHref = '/dashboard',
  isPlatformAdmin = false,
  userEmail,
}: PublicHeaderProps) {
  const pathname = usePathname() ?? '/';
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  const primaryLabel =
    dashboardHref === '/admin' ? 'Admin Portal' : 'Dashboard';
  const PrimaryIcon =
    dashboardHref === '/admin' ? ShieldCheck : LayoutDashboard;

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-brand-fg focus:shadow-lg"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-line bg-surface-1/95 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <Link href="/" className="shrink-0">
            <BrandLogo size="sm" />
          </Link>

          {/* Clean centered pill navigation (Waypoint editorial style) */}
          <nav
            aria-label="Public navigation"
            className="hidden md:flex items-center gap-1 rounded-full bg-surface-2/80 border border-line px-1.5 py-1 text-[13px]"
          >
            {NAV_LINKS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-3.5 py-1.5 rounded-full font-medium transition-colors ${
                    active
                      ? 'bg-surface-1 text-brand shadow-sm font-semibold'
                      : 'text-ink-2 hover:text-ink-1'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <ThemeToggle />

            {isAuthenticated ? (
              <>
                {isPlatformAdmin && dashboardHref !== '/admin' && (
                  <Link
                    href="/admin"
                    className="hidden sm:inline-flex items-center gap-1.5 h-9 rounded-lg px-3.5 text-xs font-medium text-ink-2 hover:text-ink-1 hover:bg-surface-2 transition-colors"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
                    <span>Admin</span>
                  </Link>
                )}
                <Link
                  href={dashboardHref}
                  title={userEmail ? `Signed in as ${userEmail}` : 'Return to workspace'}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-brand hover:bg-brand-hover text-brand-fg font-semibold text-xs h-9 px-2.5 sm:px-3.5 transition-colors shadow-sm whitespace-nowrap"
                >
                  <PrimaryIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{primaryLabel}</span>
                  <span
                    aria-hidden="true"
                    className="hidden sm:flex w-4 h-4 rounded bg-white/15 dark:bg-black/15 items-center justify-center"
                  >
                    <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                  </span>
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="hidden sm:inline-flex items-center gap-1.5 h-9 rounded-lg px-3 text-xs font-medium text-ink-2 hover:text-ink-1 hover:bg-surface-2 transition-colors whitespace-nowrap"
                >
                  <LogIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Sign in</span>
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-brand hover:bg-brand-hover text-brand-fg font-semibold text-xs h-9 px-2.5 sm:px-3.5 transition-colors shadow-sm whitespace-nowrap"
                >
                  <span>Start Pilot</span>
                  <span
                    aria-hidden="true"
                    className="hidden sm:flex w-4 h-4 rounded bg-white/15 dark:bg-black/15 items-center justify-center"
                  >
                    <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                  </span>
                </Link>
              </>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileOpen}
              aria-controls="public-mobile-menu"
              className="md:hidden p-2 rounded-lg text-ink-2 hover:text-ink-1 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              {mobileOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <>
            <div
              aria-hidden="true"
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 top-16 z-30 bg-black/45 md:hidden"
            />
            <div
              id="public-mobile-menu"
              className="relative z-40 md:hidden border-t border-line bg-surface-1 px-4 py-4 space-y-1.5 shadow-lg max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain"
            >
              {NAV_LINKS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-ink-2 hover:text-ink-1 hover:bg-surface-2"
                  >
                    <Icon className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
              <div className="pt-2 border-t border-line space-y-1">
                {isAuthenticated ? (
                  <>
                    <Link
                      href={dashboardHref}
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-brand bg-brand-soft/35 dark:bg-brand/15"
                    >
                      <PrimaryIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Go to {primaryLabel}</span>
                    </Link>
                    {isPlatformAdmin && dashboardHref !== '/admin' && (
                      <Link
                        href="/admin"
                        onClick={() => setMobileOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-ink-1 hover:bg-surface-2"
                      >
                        <ShieldCheck className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
                        <span>Super Admin Portal</span>
                      </Link>
                    )}
                  </>
                ) : (
                  <Link
                    href="/login?demo=1"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-ink-1 hover:bg-surface-2"
                  >
                    <LogIn className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
                    <span>Sign in / Try Demo</span>
                  </Link>
                )}
              </div>
            </div>
          </>
        )}
      </header>
    </>
  );
}
