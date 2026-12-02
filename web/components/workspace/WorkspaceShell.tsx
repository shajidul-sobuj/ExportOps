'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Anchor,
  Bell,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { MemberRole } from '@/lib/auth/roles';

export interface WorkspaceShellProps {
  companyName: string;
  plan: string;
  role: MemberRole;
  userEmail: string;
  isPlatformAdmin: boolean;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/shipments', label: 'Shipments', icon: Package },
  { href: '/bonds', label: 'LCs & Bonds', icon: FileSpreadsheet },
  { href: '/notifications', label: 'Notifications', icon: Bell },
  { href: '/settings', label: 'Settings', icon: Settings },
];

export default function WorkspaceShell({
  companyName,
  plan,
  role,
  userEmail,
  isPlatformAdmin,
  children,
}: WorkspaceShellProps) {
  const pathname = usePathname() ?? '';
  const [mobileOpen, setMobileOpen] = useState(false);

  const items = isPlatformAdmin
    ? [...NAV_ITEMS, { href: '/admin', label: 'Admin', icon: ShieldCheck }]
    : NAV_ITEMS;

  function renderNavLinks(onSelect?: () => void) {
    return (
      <nav aria-label="Workspace navigation" className="flex-1 px-3 py-4 space-y-1">
        {items.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onSelect}
              aria-current={active ? 'page' : undefined}
              className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                active
                  ? 'bg-emerald-500/15 text-emerald-300 font-medium border border-emerald-500/30'
                  : 'text-ink-3 hover:text-ink-1 hover:bg-white/[0.04]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <div className="min-h-screen bg-app text-ink-1 flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 border-r border-line bg-surface-1">
        <div className="h-16 px-4 border-b border-line flex items-center gap-2.5">
          <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <Anchor className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold font-display truncate">ExportOps</div>
              <div className="text-[11px] text-ink-3 truncate">{companyName}</div>
            </div>
          </Link>
        </div>

        {renderNavLinks()}

        <div className="p-3 border-t border-line space-y-2">
          <div className="px-2.5 py-2 rounded-lg bg-surface-2 border border-line text-xs">
            <div className="font-medium text-ink-1 truncate">{userEmail}</div>
            <div className="mt-1 flex items-center gap-2 text-[11px] text-ink-3 capitalize">
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-medium">
                {role}
              </span>
              <span>{plan} plan</span>
            </div>
          </div>

          <form action="/auth/signout" method="post">
            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-ink-3 hover:text-ink-1 hover:bg-white/[0.04] transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </form>
        </div>
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[80vw] bg-surface-1 border-r border-line flex flex-col">
            <div className="h-16 px-4 border-b border-line flex items-center justify-between">
              <span className="text-sm font-bold font-display truncate">{companyName}</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
                className="p-1.5 rounded-lg text-ink-3 hover:text-ink-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavLinks(() => setMobileOpen(false))}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 px-4 sm:px-6 border-b border-line bg-surface-1/80 backdrop-blur flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 rounded-lg text-ink-3 hover:text-ink-1 hover:bg-white/[0.04]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-ink-1 truncate">{companyName}</div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/notifications"
              aria-label="Notifications"
              className="p-2 rounded-lg text-ink-3 hover:text-ink-1 hover:bg-white/[0.04]"
            >
              <Bell className="w-4 h-4" />
            </Link>
            <Link
              href="/settings"
              className="text-xs px-2.5 py-1.5 rounded-lg border border-line-strong bg-surface-2 text-ink-2 hover:text-ink-1 capitalize"
            >
              {role}
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
