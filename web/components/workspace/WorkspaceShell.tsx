'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import {
  Banknote,
  ClipboardList,
  Bell,
  Building2,
  Check,
  ChevronsUpDown,
  Files,
  FlaskConical,
  Globe2,
  HelpCircle,
  Keyboard,
  Landmark,
  LayoutDashboard,
  Languages,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  ScanText,
  Search,
  Settings,
  ShieldCheck,
  Ship,
  Sun,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { MemberRole } from '@/lib/auth/roles';
import type { PlanNotice } from '@/lib/plans';
import type { MessageKey, UiLocale } from '@/lib/i18n/translations';
import { cn } from '@/lib/utils';
import BrandLogo from '@/components/domain/BrandLogo';
import { LanguageProvider, useLanguage } from '@/components/domain/LanguageContext';
import { ToastProvider } from '@/components/domain/ToastContext';
import CommandPalette from '@/components/workspace/CommandPalette';
import ShortcutsDialog from '@/components/workspace/ShortcutsDialog';
import { resolveShortcut } from '@/lib/shortcuts';
import NotificationBell from '@/components/workspace/NotificationBell';
import { RealtimeProvider } from '@/components/workspace/RealtimeProvider';
import { Banner, Kbd } from '@/components/ui/feedback';
import { Tooltip, TooltipProvider } from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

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
  /** Pilot-ended or monthly-limit banner (§12.12), shown under the top bar. */
  planNotice?: PlanNotice | null;
  /** Interface language from the `exportops-lang` cookie. */
  locale?: UiLocale;
  children: React.ReactNode;
}

interface NavItem {
  href: string;
  labelKey: MessageKey;
  icon: LucideIcon;
}

/** Main navigation: the spec's core workflow only (IMPLEMENTATION.md §12.1). */
const PRIMARY_NAV: NavItem[] = [
  { href: '/dashboard', labelKey: 'nav.dashboard', icon: LayoutDashboard },
  { href: '/shipments', labelKey: 'nav.shipments', icon: Ship },
  { href: '/documents', labelKey: 'nav.documents', icon: Files },
  { href: '/bonds', labelKey: 'nav.bonds', icon: Landmark },
  { href: '/orders', labelKey: 'nav.orders', icon: ClipboardList },
  { href: '/payments', labelKey: 'nav.payments', icon: Banknote },
  { href: '/notifications', labelKey: 'nav.notifications', icon: Bell },
];

/** Extras beyond the spec live in a quieter "Tools" group (decision 2026-12-15). */
const TOOLS_NAV: NavItem[] = [
  { href: '/ports', labelKey: 'nav.ports', icon: Globe2 },
  { href: '/research', labelKey: 'nav.research', icon: ScanText },
];

const MOBILE_DOCK: NavItem[] = [
  { href: '/dashboard', labelKey: 'nav.dashboard', icon: LayoutDashboard },
  { href: '/shipments', labelKey: 'nav.shipments', icon: Ship },
  { href: '/documents', labelKey: 'nav.documents', icon: Files },
  { href: '/bonds', labelKey: 'nav.bonds', icon: Landmark },
];

const COLLAPSE_KEY = 'exportops-sidebar-collapsed';

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function WorkspaceShell(props: WorkspaceShellProps) {
  return (
    <LanguageProvider initialLocale={props.locale ?? 'en'}>
      <ToastProvider>
        <RealtimeProvider
          activeCompanyId={props.activeCompanyId}
          isPlatformAdmin={props.isPlatformAdmin}
          isDemoMode={props.isDemoMode}
        >
          <TooltipProvider delayDuration={300}>
            <WorkspaceShellInner {...props} />
          </TooltipProvider>
        </RealtimeProvider>
      </ToastProvider>
    </LanguageProvider>
  );
}

function useTheme(): [boolean, () => void] {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    setDark(document.documentElement.classList.contains('dark'));
  }, []);
  function toggle() {
    const next = !document.documentElement.classList.contains('dark');
    document.documentElement.classList.toggle('dark', next);
    setDark(next);
    try {
      localStorage.setItem('exportops-theme', next ? 'dark' : 'light');
    } catch {
      // storage unavailable: theme still applies for this page view
    }
  }
  return [dark, toggle];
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
  planNotice = null,
  children,
}: WorkspaceShellProps) {
  const router = useRouter();
  const { t, locale, setLocale } = useLanguage();
  const pathname = usePathname() ?? '';
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [isMac, setIsMac] = useState(false);
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await fetch('/auth/signout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      });
    } catch {
      // Navigate to /login even if request was interrupted
    }
    window.location.assign('/login');
  }
  const [dark, toggleTheme] = useTheme();
  const bn = locale === 'bn' ? 'font-bengali' : '';
  const roleLabel = role === 'owner' || role === 'admin' || role === 'member' ? t(`role.${role}`) : role;

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(COLLAPSE_KEY) === '1');
    } catch {
      // ignore
    }
    if (typeof navigator !== 'undefined') {
      const platform = navigator.platform || navigator.userAgent || '';
      setIsMac(/Mac|iPhone|iPad|iPod/i.test(platform));
    }
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  function setCollapsedPersist(next: boolean) {
    setCollapsed(next);
    try {
      localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0');
    } catch {
      // ignore
    }
  }

  async function handleSwitchCompany(targetId: string) {
    if (targetId === activeCompanyId) return;
    setSwitchingId(targetId);
    try {
      const res = await fetch('/api/company/active', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company_id: targetId }),
      });
      if (res.ok) router.refresh();
    } finally {
      setSwitchingId(null);
    }
  }

  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  useEffect(() => {
    let goArmedAt: number | null = null;
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
        return;
      }
      // Leave keys alone while a dialog (palette, sheet, modal) is open.
      if (e.defaultPrevented || document.querySelector('[role="dialog"]')) return;
      const action = resolveShortcut(e, goArmedAt, Date.now());
      goArmedAt = null;
      if (!action) return;
      e.preventDefault();
      if (action.type === 'arm-go') goArmedAt = Date.now();
      else if (action.type === 'sheet') setShortcutsOpen(true);
      else if (action.type === 'new-shipment' && !isPlatformAdminOnly) router.push('/shipments/new');
      else if (action.type === 'go' && !isPlatformAdminOnly) router.push(action.href);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [router, isPlatformAdminOnly]);

  const primary = useMemo(
    () => (isPlatformAdminOnly ? PRIMARY_NAV.filter((i) => i.href === '/notifications') : PRIMARY_NAV),
    [isPlatformAdminOnly]
  );
  const tools = isPlatformAdminOnly ? [] : TOOLS_NAV;
  const footerNav: NavItem[] = [
    ...(isPlatformAdminOnly ? [] : [{ href: '/settings', labelKey: 'nav.settings' as const, icon: Settings }]),
    ...(isPlatformAdmin ? [{ href: '/admin', labelKey: 'nav.admin' as const, icon: ShieldCheck }] : []),
  ];
  const homeHref = isPlatformAdminOnly ? '/admin' : '/dashboard';
  const userInitial = (userEmail[0] || 'U').toUpperCase();

  function renderNavLink(item: NavItem, compact: boolean) {
    const active = isActive(pathname, item.href);
    const Icon = item.icon;
    const label = t(item.labelKey);
    const link = (
      <Link
        href={item.href}
        aria-current={active ? 'page' : undefined}
        aria-label={compact ? label : undefined}
        className={cn(
          'group flex items-center rounded-lg text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40',
          compact ? 'mx-auto h-9 w-9 justify-center' : 'h-9 gap-2.5 px-2.5',
          active ? 'bg-brand-soft/45 font-semibold text-brand dark:bg-brand/15' : 'text-ink-2 hover:bg-surface-2 hover:text-ink-1'
        )}
      >
        <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-brand' : 'text-ink-3 group-hover:text-ink-1')} aria-hidden="true" />
        {!compact && <span className={cn('truncate', bn)}>{label}</span>}
      </Link>
    );
    return compact ? (
      <Tooltip content={label} side="right">
        {link}
      </Tooltip>
    ) : (
      link
    );
  }

  function renderCompanySwitcher(compact: boolean) {
    if (isPlatformAdminOnly) return null;
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={compact ? t('shell.switch_workspace', { company: companyName }) : undefined}
            className={cn(
              'flex items-center gap-2 rounded-lg border border-line bg-surface-1 text-left transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40',
              compact ? 'mx-auto h-9 w-9 justify-center' : 'w-full px-2.5 py-2'
            )}
          >
            <Building2 className="h-4 w-4 shrink-0 text-ink-3" aria-hidden="true" />
            {!compact && (
              <>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink-1">{companyName}</span>
                  <span className="block truncate text-xs capitalize text-ink-3">
                    {t('shell.plan_line', { plan, role: roleLabel })}
                  </span>
                </span>
                <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-ink-3" aria-hidden="true" />
              </>
            )}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuLabel className={bn}>{t('switcher.workspaces')}</DropdownMenuLabel>
          {companies.map((c) => {
            const current = c.id === activeCompanyId || (!activeCompanyId && c.name === companyName);
            return (
              <DropdownMenuItem key={c.id} disabled={switchingId !== null} onSelect={() => void handleSwitchCompany(c.id)}>
                <Building2 />
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{c.name}</span>
                  <span className="block text-xs capitalize text-ink-3">
                    {c.plan} · {c.role}
                  </span>
                </span>
                {current && <Check className="!text-brand" aria-label={t('shell.current_workspace')} />}
              </DropdownMenuItem>
            );
          })}
          {!isDemoMode && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/onboarding">
                  <Plus />
                  <span className={bn}>{t('switcher.add_company')}</span>
                </Link>
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  function renderSidebar(compact: boolean) {
    return (
      <>
        <div className={cn('space-y-3 pt-3', compact ? 'px-2' : 'px-3')}>
          {renderCompanySwitcher(compact)}
          {!isPlatformAdminOnly &&
            (compact ? (
              <Tooltip content={t('nav.new_shipment')} side="right">
                <Link
                  href="/shipments/new"
                  aria-label={t('nav.new_shipment')}
                  className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-brand-fg hover:bg-brand-hover"
                >
                  <Plus className="h-4 w-4" />
                </Link>
              </Tooltip>
            ) : (
              <Link
                href="/shipments/new"
                className="flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-brand text-sm font-medium text-brand-fg shadow-sm transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 focus-visible:ring-offset-2"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span className={bn}>{t('nav.new_shipment')}</span>
              </Link>
            ))}
        </div>

        <nav aria-label={t('shell.nav_label')} className={cn('flex-1 space-y-5 overflow-y-auto py-4', compact ? 'px-2' : 'px-3')}>
          <ul className="space-y-0.5">
            {primary.map((item) => (
              <li key={item.href}>
                {renderNavLink(item, compact)}
              </li>
            ))}
          </ul>
          {tools.length > 0 && (
            <div className="space-y-1">
              {!compact ? (
                <p className={cn('px-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-3', bn)}>{t('group.tools')}</p>
              ) : (
                <div className="mx-auto h-px w-6 bg-line" />
              )}
              <ul className="space-y-0.5">
                {tools.map((item) => (
                  <li key={item.href}>
                    {renderNavLink(item, compact)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </nav>

        {footerNav.length > 0 && (
          <ul className={cn('space-y-0.5 border-t border-line py-3', compact ? 'px-2' : 'px-3')}>
            {footerNav.map((item) => (
              <li key={item.href}>
                {renderNavLink(item, compact)}
              </li>
            ))}
          </ul>
        )}
      </>
    );
  }

  const isAdminPortal = pathname === '/admin' || pathname.startsWith('/admin/');
  const showMobileDock = !isPlatformAdminOnly;

  return (
    <div lang={locale} className="flex min-h-screen bg-app text-ink-1">
      <a
        href="#main"
        className={cn(
          'sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-surface-1 focus:px-3 focus:py-2 focus:text-sm focus:text-ink-1 focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-focus/40',
          bn
        )}
      >
        {t('shell.skip_to_content')}
      </a>

      {/* Desktop sidebar (hidden on /admin where AdminSideNav provides the dedicated 224px left rail) */}
      {!isAdminPortal && (
        <aside
          className={cn(
            'hidden shrink-0 border-r border-line bg-surface-1 print:hidden lg:block',
            collapsed ? 'w-[60px]' : 'w-60'
          )}
        >
          <div className="sticky top-0 flex h-screen flex-col">
          <div className={cn('flex h-14 items-center border-b border-line', collapsed ? 'justify-center px-2' : 'justify-between px-4')}>
            {!collapsed && (
              <Link href={homeHref} className="min-w-0" aria-label={t('shell.home')}>
                <BrandLogo size="sm" />
              </Link>
            )}
            <Tooltip content={collapsed ? t('shell.expand_sidebar') : t('shell.collapse_sidebar')} side="right">
              <button
                type="button"
                onClick={() => setCollapsedPersist(!collapsed)}
                aria-label={collapsed ? t('shell.expand_sidebar') : t('shell.collapse_sidebar')}
                className="rounded-md p-1.5 text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
              >
                {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
              </button>
            </Tooltip>
          </div>
          {renderSidebar(collapsed)}
          </div>
        </aside>
      )}

      {/* Mobile slide-over navigation */}
      <DialogPrimitive.Root open={mobileOpen} onOpenChange={setMobileOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 data-[state=open]:animate-fade-in lg:hidden" />
          <DialogPrimitive.Content
            id="workspace-mobile-nav"
            className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col overscroll-contain border-r border-line bg-surface-1 shadow-2xl focus:outline-none data-[state=open]:animate-slide-in-left lg:hidden"
          >
            <DialogPrimitive.Title className="sr-only">{t('shell.navigation')}</DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">{t('shell.navigation_desc')}</DialogPrimitive.Description>
            <div className="flex h-14 items-center justify-between border-b border-line px-4">
              <BrandLogo size="sm" />
              <DialogPrimitive.Close aria-label={t('shell.close_navigation')} className="rounded-md p-1.5 text-ink-3 hover:bg-surface-2 hover:text-ink-1">
                <X className="h-5 w-5" />
              </DialogPrimitive.Close>
            </div>
            {renderSidebar(false)}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-surface-1/90 px-3 backdrop-blur-md print:hidden sm:px-6">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label={t('shell.open_navigation')}
            aria-expanded={mobileOpen}
            aria-controls="workspace-mobile-nav"
            className="rounded-md p-2 text-ink-2 hover:bg-surface-2 hover:text-ink-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <Link href={homeHref} className="min-w-0 lg:hidden" aria-label={t('shell.home')}>
            <BrandLogo size="sm" />
          </Link>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="ml-auto inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface-2/60 px-2.5 text-sm text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 lg:ml-0 lg:w-80"
          >
            <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className={cn('sr-only flex-1 text-left sm:not-sr-only', bn)}>{t('header.search_placeholder')}</span>
            <span aria-hidden="true" className="hidden lg:inline-flex">
              <Kbd className="whitespace-nowrap">{isMac ? '⌘\u00A0K' : 'Ctrl\u00A0K'}</Kbd>
            </span>
          </button>

          <div className="flex shrink-0 items-center gap-1 lg:ml-auto">
            <NotificationBell hideSettingsLink={isPlatformAdminOnly} />

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={t('shell.account_menu', { email: userEmail })}
                  className="flex h-9 items-center gap-2 rounded-lg px-1.5 text-sm text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
                >
                  <span aria-hidden="true" className="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-xs font-semibold text-brand-fg">
                    {userInitial}
                  </span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-64">
                <div className="px-2 py-2">
                  <p className="truncate text-sm font-medium text-ink-1" title={userEmail}>
                    {userEmail}
                  </p>
                  <p className="mt-0.5 text-xs capitalize text-ink-3">
                    {isPlatformAdminOnly ? t('shell.platform_admin') : `${roleLabel} · ${companyName}`}
                  </p>
                </div>
                <DropdownMenuSeparator />
                {!isPlatformAdminOnly && (
                  <DropdownMenuItem asChild>
                    <Link href="/settings">
                      <Settings />
                      <span className={bn}>{t('nav.settings')}</span>
                    </Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onSelect={(e) => { e.preventDefault(); toggleTheme(); }}>
                  {dark ? <Sun /> : <Moon />}
                  <span className={bn}>{dark ? t('nav.theme_light') : t('nav.theme_dark')}</span>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={(e) => { e.preventDefault(); setLocale(locale === 'en' ? 'bn' : 'en'); }}>
                  <Languages />
                  <span className={locale === 'en' ? 'font-bengali' : ''}>{t('nav.language')}</span>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/help">
                    <HelpCircle />
                    <span className={bn}>{t('nav.help')}</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setShortcutsOpen(true)}>
                  <Keyboard />
                  <span className={bn}>{t('keys.open')}</span>
                  <Kbd className="ml-auto">?</Kbd>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  disabled={signingOut}
                  onSelect={(e) => {
                    e.preventDefault();
                    void handleSignOut();
                  }}
                >
                  <LogOut />
                  <span className={bn}>{t('nav.sign_out')}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {isDemoMode && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-brand-soft/30 px-4 py-2 text-xs text-ink-2 dark:bg-brand/10 print:hidden sm:px-6">
            <span className="inline-flex items-center gap-2">
              <FlaskConical className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
              <span>
                <strong className="font-semibold text-ink-1">{t('shell.demo_title')}</strong> {t('shell.demo_body')}
              </span>
            </span>
            <button
              type="button"
              disabled={signingOut}
              onClick={() => void handleSignOut()}
              className="font-semibold text-brand underline-offset-4 hover:underline disabled:opacity-50"
            >
              {t('shell.exit_demo')}
            </button>
          </div>
        )}

        {planNotice && (
          <Banner
            tone={
              planNotice.kind === 'plan_expired' || planNotice.kind === 'pilot_ended'
                ? 'err'
                : 'warn'
            }
            className="rounded-none border-x-0 border-t-0 px-4 py-2 print:hidden sm:px-6"
            action={
              role !== 'member' ? (
                <Link
                  href="/settings#plan"
                  className="text-sm font-semibold text-brand underline-offset-4 hover:underline"
                >
                  {planNotice.kind === 'plan_expired' || planNotice.kind === 'plan_grace'
                    ? t('shell.renew_plan')
                    : t('shell.request_upgrade')}
                </Link>
              ) : undefined
            }
          >
            <span className="text-ink-1">
              {planNotice.kind === 'pilot_ended'
                ? t('shell.plan_pilot_ended')
                : planNotice.kind === 'plan_expired'
                  ? t('shell.plan_expired', { plan: planNotice.planLabel })
                  : planNotice.kind === 'plan_grace'
                    ? t('shell.plan_grace', {
                        plan: planNotice.planLabel,
                        days: String(planNotice.graceDaysRemaining ?? 1),
                      })
                    : t('shell.plan_limit_reached', { plan: planNotice.planLabel })}
            </span>
          </Banner>
        )}

        <main
          id="main"
          tabIndex={-1}
          className={cn(
            'focus:outline-none',
            isAdminPortal
              ? showMobileDock
                ? 'w-full flex-1 pb-24 lg:pb-0'
                : 'w-full flex-1'
              : 'mx-auto w-full max-w-[1440px] flex-1 p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-10'
          )}
        >
          {children}
        </main>
      </div>

      {/* Mobile bottom navigation: 4 core destinations + menu */}
      {showMobileDock && (
        <nav
          aria-label={t('shell.quick_nav')}
          className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-surface-1/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md print:hidden lg:hidden"
        >
          {MOBILE_DOCK.map((tab) => {
            const active = isActive(pathname, tab.href);
            const Icon = tab.icon;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors',
                  active ? 'text-brand' : 'text-ink-3 hover:text-ink-1'
                )}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className={cn('max-w-full truncate px-1', bn)}>{t(tab.labelKey)}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-expanded={mobileOpen}
            aria-controls="workspace-mobile-nav"
            className="flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-ink-3 hover:text-ink-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus/40"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
            <span className={bn}>{t('nav.more')}</span>
          </button>
        </nav>
      )}

      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} isPlatformAdmin={isPlatformAdmin} />
      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
    </div>
  );
}
