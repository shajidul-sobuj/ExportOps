'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowRight,
  BookOpen,
  CreditCard,
  Layers,
  LogIn,
  Menu,
  MonitorPlay,
  ShieldCheck,
  X,
} from 'lucide-react';
import BrandLogo from '@/components/domain/BrandLogo';
import ThemeToggle from '@/components/domain/ThemeToggle';

const NAV_LINKS = [
  { href: '/#product-tour', label: 'Product', icon: MonitorPlay },
  { href: '/#rules', label: 'Rules (R01–R28)', icon: ShieldCheck },
  { href: '/#capabilities', label: 'Capabilities', icon: Layers },
  { href: '/pricing', label: 'Pricing', icon: CreditCard },
  { href: '/help', label: 'Help', icon: BookOpen },
];

export default function PublicHeader() {
  const pathname = usePathname() ?? '/';
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface-1/90 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="shrink-0">
          <BrandLogo size="sm" />
        </Link>

        <nav aria-label="Public navigation" className="hidden md:flex items-center gap-1 text-sm">
          {NAV_LINKS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
                  active
                    ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/10'
                    : 'text-ink-2 hover:text-ink-1 hover:bg-surface-2'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link
            href="/login"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium text-ink-2 hover:text-ink-1 hover:bg-surface-2 transition-colors"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign in</span>
          </Link>
          <Link
            href="/signup"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-semibold text-xs sm:text-sm px-3.5 py-2 transition-colors shadow-sm"
          >
            <span>Start free pilot</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            className="md:hidden p-2 rounded-lg text-ink-2 hover:text-ink-1 hover:bg-surface-2"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-line bg-surface-1 px-4 py-4 space-y-1.5 shadow-lg">
          {NAV_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium text-ink-2 hover:text-ink-1 hover:bg-surface-2"
              >
                <Icon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>{item.label}</span>
              </Link>
            );
          })}
          <div className="pt-2 border-t border-line">
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-semibold text-ink-1 hover:bg-surface-2"
            >
              <LogIn className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Sign in / Try Demo</span>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
