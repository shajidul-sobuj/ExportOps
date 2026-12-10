'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  Building2,
  Check,
  ChevronsUpDown,
  Crown,
  FileText,
  Files,
  FlaskConical,
  Globe2,
  HelpCircle,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  PackagePlus,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Printer,
  ScanSearch,
  ScanText,
  Search,
  Shield,
  ShieldCheck,
  Ship,
  SlidersHorizontal,
  UserCheck,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { MemberRole } from '@/lib/auth/roles';
import BrandLogo from '@/components/domain/BrandLogo';
import { LanguageProvider, LanguageToggle, useLanguage } from '@/components/domain/LanguageContext';
import { ToastProvider } from '@/components/domain/ToastContext';
import ThemeToggle from '@/components/domain/ThemeToggle';
import CommandPalette from '@/components/workspace/CommandPalette';
import NotificationBell from '@/components/workspace/NotificationBell';
import { RealtimeProvider } from '@/components/workspace/RealtimeProvider';

export interface CompanyOption {
  id: string;
  name: string;
  plan: string;
  role: MemberRole;
}

export interface WorkspaceShellProps {
  activeCompanyId?: string;
  companyName: string;
  companies?: CompanyOption[];
  plan: string;
  role: MemberRole;
  userEmail: string;
  isPlatformAdmin: boolean;
  isPlatformAdminOnly?: boolean;
  isDemoMode?: boolean;
  children: React.ReactNode;
}

interface NavItem {
  href: string;
  labelKey: string;
  icon: LucideIcon;
  group: 'operations' | 'monitoring' | 'workspace';
}

const NAV_ITEMS: NavItem[] = [
  { href: '/dashboard', labelKey: 'nav.dashboard', icon: LayoutDashboard, group: 'operations' },
  { href: '/shipments', labelKey: 'nav.shipments', icon: Ship, group: 'operations' },
  { href: '/ports', labelKey: 'nav.ports', icon: Globe2, group: 'operations' },
  { href: '/documents', labelKey: 'nav.documents', icon: Files, group: 'operations' },
  { href: '/bonds', labelKey: 'nav.bonds', icon: Landmark, group: 'operations' },
  { href: '/research', labelKey: 'nav.research', icon: ScanText, group: 'operations' },
  { href: '/notifications', labelKey: 'nav.notifications', icon: Bell, group: 'monitoring' },
  { href: '/settings', labelKey: 'nav.settings', icon: SlidersHorizontal, group: 'workspace' },
];

const GROUP_KEYS: Record<NavItem['group'], string> = {
  operations: 'group.operations',
  monitoring: 'group.monitoring',
  workspace: 'group.workspace',
};

function resolveHeaderContext(pathname: string): { titleKey: string; icon: LucideIcon } {
  if (pathname.startsWith('/shipments/new')) return { titleKey: 'header.new_shipment', icon: PackagePlus };
  if (pathname.endsWith('/report')) return { titleKey: 'header.bank_pack', icon: Printer };
  if (pathname.startsWith('/shipments')) return { titleKey: 'nav.shipments', icon: Ship };
  if (pathname.startsWith('/ports')) return { titleKey: 'header.ports', icon: Globe2 };
  if (pathname === '/documents') return { titleKey: 'header.document_hub', icon: Files };
  if (pathname.startsWith('/documents')) return { titleKey: 'header.review_studio', icon: ScanSearch };
  if (pathname.startsWith('/bonds')) return { titleKey: 'header.bondiq', icon: Landmark };
  if (pathname.startsWith('/research')) return { titleKey: 'header.research', icon: ScanText };
  if (pathname.startsWith('/notifications')) return { titleKey: 'nav.notifications', icon: Bell };
  if (pathname.startsWith('/settings/invoices')) return { titleKey: 'header.invoice', icon: FileText };
  if (pathname.startsWith('/settings')) return { titleKey: 'nav.settings', icon: SlidersHorizontal };
  if (pathname.startsWith('/admin')) return { titleKey: 'header.admin', icon: ShieldCheck };
  return { titleKey: 'nav.dashboard', icon: LayoutDashboard };
}

function RoleIcon({ role }: { role: MemberRole }) {
  if (role === 'owner') return <Crown className="w-3 h-3 text-amber-700 dark:text-[#EFC352]" aria-hidden="true" />;
  if (role === 'admin') return <Shield className="w-3 h-3 text-[#165144] dark:text-[#41B784]" aria-hidden="true" />;
  return <UserCheck className="w-3 h-3 text-sky-700 dark:text-sky-300" aria-hidden="true" />;
}

export default function WorkspaceShell(props: WorkspaceShellProps) {
  return (
    <LanguageProvider>
      <ToastProvider>
        <RealtimeProvider
          activeCompanyId={props.activeCompanyId}
          isPlatformAdmin={props.isPlatformAdmin}
          isDemoMode={props.isDemoMode}
        >
          <WorkspaceShellInner {...props} />
        </RealtimeProvider>
      </ToastProvider>
    </LanguageProvider>
  );
}

function WorkspaceShellInner({
  activeCompanyId,
  companyName,
  companies = [],
  plan,
  role,
  userEmail,
  isPlatformAdmin,
  isPlatformAdminOnly = false,
  isDemoMode = false,
  children,
}: WorkspaceShellProps) {
  const router = useRouter();
  const { t, locale } = useLanguage();
  const pathname = usePathname() ?? '';
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [switchingId, setSwitchingId] = useState<string | null>(null);

  async function handleSwitchCompany(targetId: string) {
    if (targetId === activeCompanyId) {
      setSwitcherOpen(false);
      return;
    }
    setSwitchingId(targetId);
    try {
      const res = await fetch('/api/company/active', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company_id: targetId }),
      });
      if (res.ok) {
        setSwitcherOpen(false);
        router.refresh();
      }
    } finally {
      setSwitchingId(null);
    }
  }

  // Global Cmd+K / Ctrl+K shortcut for CommandPalette
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const items: NavItem[] = useMemo(() => {
    if (isPlatformAdminOnly) {
      return [
        { href: '/admin', labelKey: 'nav.admin', icon: ShieldCheck, group: 'workspace' },
        { href: '/notifications', labelKey: 'nav.notifications', icon: Bell, group: 'monitoring' },
      ];
    }
    return isPlatformAdmin
      ? [
          ...NAV_ITEMS,
          { href: '/admin', labelKey: 'nav.admin', icon: ShieldCheck, group: 'workspace' },
        ]
      : NAV_ITEMS;
  }, [isPlatformAdmin, isPlatformAdminOnly]);

  const headerCtx = useMemo(() => resolveHeaderContext(pathname), [pathname]);
  const HeaderIcon = headerCtx.icon;

  const userInitial = (userEmail[0] || 'U').toUpperCase();

  function renderNavGroups(isCompact: boolean, onSelect?: () => void) {
    const groups: NavItem['group'][] = ['operations', 'monitoring', 'workspace'];
    return (
      <nav aria-label="Workspace navigation" className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
        {/* Quick action */}
        {!isPlatformAdminOnly && (
          <Link
            href="/shipments/new"
            onClick={onSelect}
            title={isCompact ? t('nav.new_shipment') : undefined}
            className={`flex items-center justify-center gap-2 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612] font-semibold text-xs shadow-sm transition-colors ${
              isCompact ? 'h-10 w-10 mx-auto px-0' : 'px-3.5 py-2.5 w-full'
            }`}
          >
            <PackagePlus className="w-4 h-4 shrink-0" />
            {!isCompact && <span className={locale === 'bn' ? 'font-bengali' : ''}>{t('nav.new_shipment')}</span>}
          </Link>
        )}

        {groups.map((groupKey) => {
          const groupItems = items.filter((i) => i.group === groupKey);
          if (groupItems.length === 0) return null;
          return (
            <div key={groupKey} className="space-y-1">
              {!isCompact && (
                <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-ink-3">
                  {t(GROUP_KEYS[groupKey])}
                </div>
              )}
              {groupItems.map((item) => {
                const active =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);
                const Icon = item.icon;
                const label = t(item.labelKey);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onSelect}
                    title={isCompact ? label : undefined}
                    aria-current={active ? 'page' : undefined}
                    className={`group relative flex items-center rounded-xl text-sm transition-all ${
                      isCompact ? 'justify-center h-10 w-10 mx-auto px-0' : 'gap-3 px-3 py-2.5'
                    } ${
                      active
                        ? 'bg-[#D2E3AA]/50 dark:bg-[#41B784]/15 text-[#165144] dark:text-[#41B784] font-semibold border border-[#165144]/15 dark:border-[#41B784]/30'
                        : 'text-ink-3 hover:text-ink-1 hover:bg-surface-2 border border-transparent'
                    }`}
                  >
                    {active && !isCompact && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-2 bottom-2 w-0.5 rounded-full bg-[#165144] dark:bg-[#41B784]"
                      />
                    )}
                    <Icon
                      className={`w-4 h-4 shrink-0 transition-colors ${
                        active ? 'text-[#165144] dark:text-[#41B784]' : 'text-ink-3 group-hover:text-ink-1'
                      }`}
                    />
                    {!isCompact && (
                      <span className={`truncate ${locale === 'bn' ? 'font-bengali' : ''}`}>
                        {label}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>
    );
  }

  return (
    <div className="min-h-screen bg-app text-ink-1 flex">
      {/* Desktop Navigation: Single Unified Sidebar (collapses cleanly into branded Forest Icon Rail) */}
      {collapsed ? (
        <aside className="print:hidden hidden lg:flex lg:flex-col items-center w-[64px] shrink-0 bg-[#165144] text-white/80 py-3.5 justify-between sticky top-0 h-screen z-40">
          <div className="flex flex-col items-center gap-3 w-full">
            <Link
              href={isPlatformAdminOnly ? '/admin' : '/dashboard'}
              title={isPlatformAdminOnly ? 'Super Admin Portal' : 'ExportOps Control Tower'}
              className="w-9 h-9 rounded-xl bg-[#D2E3AA] text-[#165144] hover:brightness-105 flex items-center justify-center transition-all shadow-sm"
            >
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="w-5 h-5">
                <path
                  d="M12 2.75L20 7.25V16.75L12 21.25L4 16.75V7.25L12 2.75Z"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinejoin="round"
                />
                <path
                  d="M8.75 13.4L11 15.65L15.75 10.4"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </Link>

            <div className="w-7 h-px bg-white/15 my-0.5" />

            {!isPlatformAdminOnly && (
              <Link
                href="/shipments/new"
                title={t('nav.new_shipment')}
                aria-label={t('nav.new_shipment')}
                className="w-10 h-10 rounded-xl bg-[#D2E3AA]/20 hover:bg-[#D2E3AA]/30 text-[#D2E3AA] border border-[#D2E3AA]/30 flex items-center justify-center transition-colors"
              >
                <PackagePlus className="w-[18px] h-[18px]" />
              </Link>
            )}

            <div className="flex flex-col items-center gap-1.5 w-full px-2">
              {items.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                const Icon = item.icon;
                const label = t(item.labelKey);
                return (
                  <Link
                    key={`rail-${item.href}`}
                    href={item.href}
                    title={label}
                    aria-label={label}
                    className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${
                      active
                        ? 'bg-white text-[#165144] shadow-sm'
                        : 'text-white/75 hover:text-white hover:bg-white/12'
                    }`}
                  >
                    <Icon className="w-[18px] h-[18px]" />
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col items-center gap-2.5 w-full px-2">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="w-9 h-9 rounded-xl text-white/75 hover:text-white hover:bg-white/12 flex items-center justify-center transition-colors"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
            <Link
              href="/help"
              title="Help & Guides"
              className="w-9 h-9 rounded-xl text-white/75 hover:text-white hover:bg-white/12 flex items-center justify-center transition-colors"
            >
              <HelpCircle className="w-4 h-4" />
            </Link>
            <div
              title={`${userEmail} (${role})`}
              className="w-8 h-8 rounded-full bg-[#D2E3AA] text-[#165144] font-bold text-xs flex items-center justify-center border border-white/30"
            >
              {userInitial}
            </div>
          </div>
        </aside>
      ) : (
        <aside className="print:hidden hidden lg:flex lg:flex-col w-60 shrink-0 border-r border-line bg-surface-1 sticky top-0 h-screen">
          <div className="h-16 px-4 border-b border-line flex items-center justify-between gap-2">
            <Link
              href={isPlatformAdminOnly ? '/admin' : '/dashboard'}
              className="min-w-0 flex items-center"
            >
              <BrandLogo size="sm" />
            </Link>
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              title="Collapse sidebar to icon rail"
              className="p-1.5 rounded-lg text-ink-3 hover:text-ink-1 hover:bg-surface-2 transition-colors shrink-0"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>

        {/* Company / Multi-Factory Switcher */}
          <div className="px-3 pt-3 relative">
            <button
              type="button"
              onClick={() => setSwitcherOpen((prev) => !prev)}
              aria-expanded={switcherOpen}
              className="w-full flex items-center justify-between gap-2 rounded-xl bg-surface-2/80 hover:bg-surface-2 border border-line px-3 py-2 text-left transition-colors"
            >
              <div className="min-w-0 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#165144] dark:text-[#41B784] shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-ink-1 truncate">{companyName}</div>
                  <div className="text-[10px] text-ink-3 capitalize truncate">
                    {role} &middot; {plan}
                  </div>
                </div>
              </div>
              <ChevronsUpDown className="w-3.5 h-3.5 text-ink-3 shrink-0" />
            </button>

            {switcherOpen && (
              <div className="absolute left-3 right-3 mt-1.5 z-40 rounded-xl bg-surface-1 border border-line-strong shadow-xl p-1.5 space-y-1">
                <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-ink-3">
                  {t('switcher.workspaces')}
                </div>
                {companies.length > 0 &&
                  companies.map((c) => {
                    const isCurrent =
                      c.id === activeCompanyId || (!activeCompanyId && c.name === companyName);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        disabled={switchingId !== null}
                        onClick={() => void handleSwitchCompany(c.id)}
                        className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                          isCurrent
                            ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-300 font-semibold'
                            : 'text-ink-2 hover:bg-surface-2 hover:text-ink-1'
                        }`}
                      >
                        <span className="truncate">{c.name}</span>
                        {isCurrent && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                {companies.length === 0 && (
                  <div className="px-2.5 py-1.5 text-[11px] text-ink-3">
                    Platform-wide admin session
                  </div>
                )}
                {!isDemoMode && (
                  <Link
                    href="/onboarding"
                    onClick={() => setSwitcherOpen(false)}
                    className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs text-ink-3 hover:text-ink-1 hover:bg-surface-2 border-t border-line mt-1 pt-2 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5 text-emerald-500" />
                    <span className={locale === 'bn' ? 'font-bengali' : ''}>
                      {t('switcher.add_company')}
                    </span>
                  </Link>
                )}
              </div>
            )}
          </div>

        {renderNavGroups(false)}

        <div className="p-3 border-t border-line space-y-2">
          <div className="p-2.5 rounded-xl bg-surface-2/80 border border-line flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-[#165144] text-[#D2E3AA] font-semibold text-xs flex items-center justify-center shrink-0">
              {userInitial}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-medium text-ink-1 truncate" title={userEmail}>
                {userEmail}
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ink-3 capitalize">
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-surface-1 border border-line text-[10px] font-medium text-ink-2">
                  <RoleIcon role={role} />
                  <span>{role}</span>
                </span>
                <span className="truncate">{plan}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <Link
              href="/help"
              className="flex-1 px-3 py-2 flex items-center justify-center gap-1.5 rounded-xl text-xs font-medium text-ink-3 hover:text-ink-1 hover:bg-surface-2 transition-colors"
            >
              <HelpCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Help</span>
            </Link>
            <form action="/auth/signout" method="post" className="flex-1">
              <button
                type="submit"
                className="w-full px-3 py-2 flex items-center justify-center gap-1.5 rounded-xl text-xs font-medium text-ink-3 hover:text-[#DD5555] hover:bg-rose-500/10 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>{t('nav.sign_out')}</span>
              </button>
            </form>
          </div>
        </div>
      </aside>
      )}

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-surface-1 border-r border-line-strong flex flex-col shadow-2xl">
            <div className="h-16 px-4 border-b border-line flex items-center justify-between gap-2">
              <BrandLogo size="sm" subtitle={companyName} />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
                className="p-1.5 rounded-lg text-ink-3 hover:text-ink-1 hover:bg-surface-2"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavGroups(false, () => setMobileOpen(false))}
            <div className="p-3 border-t border-line space-y-2">
              <div className="px-3 py-2 rounded-xl bg-surface-2 border border-line text-xs">
                <div className="font-medium text-ink-1 truncate">{userEmail}</div>
                <div className="mt-1 flex items-center gap-2 text-[11px] text-ink-3 capitalize">
                  <span className="inline-flex items-center gap-1 text-[#165144] dark:text-[#41B784]">
                    <RoleIcon role={role} />
                    {role}
                  </span>
                  <span>&middot;</span>
                  <span>{plan} plan</span>
                </div>
              </div>
              <form action="/auth/signout" method="post">
                <button
                  type="submit"
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-ink-3 hover:text-[#b83232] dark:hover:text-[#FCA5A5] hover:bg-[#DD5555]/10 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign out</span>
                </button>
              </form>
            </div>
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="print:hidden sticky top-0 z-30 h-16 px-4 sm:px-6 border-b border-line bg-surface-1/85 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 rounded-lg text-ink-3 hover:text-ink-1 hover:bg-surface-2"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="hidden sm:flex w-7 h-7 rounded-lg bg-[#D2E3AA]/40 dark:bg-[#41B784]/12 border border-[#165144]/20 dark:border-[#41B784]/25 items-center justify-center text-[#165144] dark:text-[#41B784] shrink-0">
                <HeaderIcon className="w-3.5 h-3.5" />
              </span>
              <div className="min-w-0">
                <div className={`text-sm font-semibold text-ink-1 truncate ${locale === 'bn' ? 'font-bengali' : ''}`}>
                  {t(headerCtx.titleKey)}
                </div>
                <div className="text-[11px] text-ink-3 flex items-center gap-1 truncate sm:hidden">
                  <Building2 className="w-3 h-3 shrink-0" />
                  <span className="truncate">{companyName}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Quick search (Cmd+K)"
              className="inline-flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg bg-surface-2 hover:bg-surface-1 border border-line text-xs text-ink-3 hover:text-ink-1 transition-colors"
            >
              <Search className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784] shrink-0" />
              <span className="hidden md:inline">{t('header.search_placeholder')}</span>
              <kbd className="hidden xl:inline-block px-1.5 py-0.5 rounded bg-surface-1 border border-line font-mono text-[10px] text-ink-3">
                ⌘K
              </kbd>
            </button>

            <LanguageToggle />

            <ThemeToggle />

            <NotificationBell hideSettingsLink={isPlatformAdminOnly} />

            <Link
              href={isPlatformAdminOnly ? '/admin' : '/settings'}
              title={`${userEmail} (${isPlatformAdminOnly ? 'Super Admin' : role})`}
              className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg border border-line bg-surface-2 hover:bg-surface-1 text-ink-2 hover:text-ink-1 capitalize transition-colors"
            >
              <RoleIcon role={role} />
              <span className="hidden xl:inline">{isPlatformAdminOnly ? 'Admin' : role}</span>
            </Link>
          </div>
        </header>

        {isDemoMode && (
          <div className="print:hidden px-4 sm:px-6 py-2 bg-[#D2E3AA]/35 dark:bg-[#165144]/30 border-b border-[#165144]/20 dark:border-[#41B784]/25 flex flex-wrap items-center justify-between gap-2 text-xs text-[#165144] dark:text-[#D2E3AA]">
            <span className="inline-flex items-center gap-2">
              <FlaskConical className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784] shrink-0" />
              <span>
                <strong>Demo testing mode</strong> ({userEmail}) · Showing Appendix B sample workspace data.
              </span>
            </span>
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                className="text-[#165144] hover:text-[#103d33] dark:text-[#41B784] dark:hover:text-white underline font-semibold"
              >
                Exit demo
              </button>
            </form>
          </div>
        )}

        <main className="flex-1 p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Thumb Dock (< lg) */}
      {!isPlatformAdminOnly && (
        <nav
          aria-label="Mobile quick navigation"
          className="print:hidden lg:hidden fixed bottom-3 inset-x-3 z-40 rounded-2xl bg-surface-1/95 backdrop-blur-md border border-line-strong shadow-2xl px-1.5 py-1.5 grid grid-cols-5 gap-1"
        >
          {[
            { href: '/dashboard', shortLabel: 'Tower', labelKey: 'nav.dashboard', icon: LayoutDashboard },
            { href: '/shipments', shortLabel: 'Shipments', labelKey: 'nav.shipments', icon: Ship },
            { href: '/documents', shortLabel: 'Docs', labelKey: 'nav.documents', icon: Files },
            { href: '/bonds', shortLabel: 'BondIQ', labelKey: 'nav.bonds', icon: Landmark },
            { href: '/settings', shortLabel: 'Settings', labelKey: 'nav.settings', icon: SlidersHorizontal },
          ].map((tab) => {
            const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
            const Icon = tab.icon;
            const fullLabel = t(tab.labelKey);
            return (
              <Link
                key={`mob-${tab.href}`}
                href={tab.href}
                aria-label={fullLabel}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 px-1 text-[10px] font-semibold transition-all ${
                  active
                    ? 'bg-[#165144] text-white dark:bg-[#41B784] dark:text-[#0b1612] shadow-sm'
                    : 'text-ink-3 hover:text-ink-1 hover:bg-surface-2'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate max-w-full leading-tight">{tab.shortLabel}</span>
              </Link>
            );
          })}
        </nav>
      )}

      <CommandPalette
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        isPlatformAdmin={isPlatformAdmin}
      />
    </div>
  );
}
