'use client';
import { useLanguage } from '@/components/domain/LanguageContext';
import type { MessageKey } from '@/lib/i18n/translations';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Bell,
  BookOpen,
  CornerDownLeft,
  Files,
  Landmark,
  LayoutDashboard,
  Loader2,
  PackagePlus,
  Scale,
  ScanText,
  Search,
  ShieldCheck,
  Ship,
  SlidersHorizontal,
  X,
  type LucideIcon,
} from 'lucide-react';

interface PaletteItem {
  id: string;
  label: string;
  sublabel?: string;
  href: string;
  group: 'Navigation' | 'Shipments' | 'LCs' | 'Bonds & UDs';
  icon: LucideIcon;
  badge?: string;
}

interface SearchApiResponse {
  results?: {
    shipments?: { id: string; reference: string; buyer_name: string | null; status: string }[];
    lcs?: { id: string; lc_number: string; applicant_name: string | null; status: string }[];
    bonds?: {
      id: string;
      reference_no: string;
      kind: string;
      issuer: string | null;
      status: string;
    }[];
  };
}

const GROUP_KEYS: Record<'Navigation' | 'Shipments' | 'LCs' | 'Bonds & UDs', MessageKey> = {
  Navigation: 'cmd.group_navigation',
  Shipments: 'cmd.group_shipments',
  LCs: 'cmd.group_lcs',
  'Bonds & UDs': 'cmd.group_bonds',
};

export default function CommandPalette({
  open,
  onClose,
  isPlatformAdmin,
}: {
  open: boolean;
  onClose: () => void;
  isPlatformAdmin: boolean;
}) {
  const router = useRouter();
  const { t: tr } = useLanguage();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [remoteItems, setRemoteItems] = useState<PaletteItem[]>([]);

  const navItems: PaletteItem[] = useMemo(() => {
    const base: PaletteItem[] = [
      {
        id: 'nav-dashboard',
        label: tr('nav.dashboard'),
        sublabel: tr('cmd.dashboard_sub'),
        href: '/dashboard',
        group: 'Navigation',
        icon: LayoutDashboard,
      },
      {
        id: 'nav-shipments',
        label: tr('nav.shipments'),
        sublabel: tr('cmd.shipments_sub'),
        href: '/shipments',
        group: 'Navigation',
        icon: Ship,
      },
      {
        id: 'nav-documents',
        label: tr('nav.documents'),
        sublabel: tr('cmd.docs_sub'),
        href: '/documents',
        group: 'Navigation',
        icon: Files,
      },
      {
        id: 'nav-new-shipment',
        label: tr('nav.new_shipment'),
        sublabel: tr('cmd.new_sub'),
        href: '/shipments/new',
        group: 'Navigation',
        icon: PackagePlus,
      },
      {
        id: 'nav-bonds',
        label: tr('header.bondiq'),
        sublabel: tr('cmd.bonds_sub'),
        href: '/bonds',
        group: 'Navigation',
        icon: Landmark,
      },
      {
        id: 'nav-research',
        label: tr('header.research'),
        sublabel: tr('cmd.research_sub'),
        href: '/research',
        group: 'Navigation',
        icon: ScanText,
      },
      {
        id: 'nav-notifications',
        label: tr('nav.notifications'),
        sublabel: tr('cmd.notif_sub'),
        href: '/notifications',
        group: 'Navigation',
        icon: Bell,
      },
      {
        id: 'nav-settings',
        label: tr('nav.settings'),
        sublabel: tr('cmd.settings_sub'),
        href: '/settings',
        group: 'Navigation',
        icon: SlidersHorizontal,
      },
      {
        id: 'nav-help',
        label: tr('cmd.help'),
        sublabel: tr('cmd.help_sub'),
        href: '/help',
        group: 'Navigation',
        icon: BookOpen,
      },
    ];
    if (isPlatformAdmin) {
      base.push({
        id: 'nav-admin',
        label: tr('header.admin'),
        sublabel: tr('cmd.admin_sub'),
        href: '/admin',
        group: 'Navigation',
        icon: ShieldCheck,
      });
    }
    return base;
  }, [isPlatformAdmin, tr]);

  // Reset state and focus input when opened
  useEffect(() => {
    if (!open) return;
    setQuery('');
    setRemoteItems([]);
    setActiveIdx(0);
    const t = setTimeout(() => inputRef.current?.focus(), 10);
    return () => clearTimeout(t);
  }, [open]);

  // Debounced search against /api/search
  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 1) {
      setRemoteItems([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
          cache: 'no-store',
        });
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as SearchApiResponse;
        if (cancelled) return;

        const next: PaletteItem[] = [];
        for (const s of json.results?.shipments ?? []) {
          next.push({
            id: `ship-${s.id}`,
            label: s.reference,
            sublabel: s.buyer_name ?? tr('cmd.no_buyer'),
            href: `/shipments/${s.id}`,
            group: 'Shipments',
            icon: Ship,
            badge: s.status.replaceAll('_', ' '),
          });
        }
        for (const l of json.results?.lcs ?? []) {
          next.push({
            id: `lc-${l.id}`,
            label: l.lc_number,
            sublabel: l.applicant_name ?? tr('bonds.applicant_not_set'),
            href: `/bonds/lc/${l.id}`,
            group: 'LCs',
            icon: Landmark,
            badge: l.status,
          });
        }
        for (const b of json.results?.bonds ?? []) {
          next.push({
            id: `bond-${b.id}`,
            label: b.reference_no,
            sublabel: `${b.kind.toUpperCase()}${b.issuer ? ` · ${b.issuer}` : ''}`,
            href: `/bonds/entry/${b.id}`,
            group: 'Bonds & UDs',
            icon: Scale,
            badge: b.status,
          });
        }
        setRemoteItems(next);
        setActiveIdx(0);
      } catch {
        // Non-fatal search failure
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, query, tr]);

  const filteredNav = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return navItems;
    return navItems.filter(
      (i) =>
        i.label.toLowerCase().includes(q) || (i.sublabel ?? '').toLowerCase().includes(q)
    );
  }, [navItems, query]);

  const allItems = useMemo(() => [...remoteItems, ...filteredNav], [remoteItems, filteredNav]);

  function selectItem(item: PaletteItem) {
    onClose();
    router.push(item.href);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => (allItems.length > 0 ? (i + 1) % allItems.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => (allItems.length > 0 ? (i - 1 + allItems.length) % allItems.length : 0));
    } else if (e.key === 'Enter' && allItems[activeIdx]) {
      e.preventDefault();
      selectItem(allItems[activeIdx]);
    }
  }

  if (!open) return null;

  const groupedOrder: PaletteItem['group'][] = ['Shipments', 'LCs', 'Bonds & UDs', 'Navigation'];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tr('cmd.dialog_label')}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start justify-center pt-[12vh] px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-surface-1 border border-line-strong shadow-2xl overflow-hidden animate-scale-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search input */}
        <div className="px-4 py-3.5 border-b border-line flex items-center gap-3">
          {loading ? (
            <Loader2 className="w-4 h-4 text-brand animate-spin shrink-0" />
          ) : (
            <Search className="w-4 h-4 text-ink-3 shrink-0" />
          )}
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={tr('cmd.placeholder')}
            className="flex-1 bg-transparent text-sm text-ink-1 placeholder:text-ink-3/70 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('cmd.close')}
            className="p-1 rounded-lg text-ink-3 hover:text-ink-1 hover:bg-surface-2"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results list */}
        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-3">
          {allItems.length === 0 ? (
            <div className="py-10 text-center text-xs text-ink-3">
              {tr('cmd.no_match', { query })}
            </div>
          ) : (
            groupedOrder.map((group) => {
              const itemsInGroup = allItems.filter((i) => i.group === group);
              if (itemsInGroup.length === 0) return null;
              return (
                <div key={group} className="space-y-1">
                  <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-widest text-ink-3">
                    {tr(GROUP_KEYS[group])}
                  </div>
                  {itemsInGroup.map((item) => {
                    const globalIdx = allItems.indexOf(item);
                    const isFocused = globalIdx === activeIdx;
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setActiveIdx(globalIdx)}
                        onClick={() => selectItem(item)}
                        className={`w-full rounded-xl px-3 py-2.5 flex items-center justify-between gap-3 text-left transition-colors ${
                          isFocused
                            ? 'bg-[#D2E3AA]/40 dark:bg-[#41B784]/15 border border-brand/30 text-ink-1'
                            : 'border border-transparent text-ink-2 hover:bg-surface-2'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${
                              isFocused
                                ? 'bg-[#D2E3AA]/60 dark:bg-[#41B784]/20 border-brand/30 text-brand'
                                : 'bg-surface-2 border-line text-ink-3'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-medium truncate font-bengali">
                              {item.label}
                            </div>
                            {item.sublabel && (
                              <div className="text-[11px] text-ink-3 truncate font-bengali">
                                {item.sublabel}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {item.badge && (
                            <span className="px-2 py-0.5 rounded bg-surface-2 border border-line text-[10px] text-ink-3 capitalize">
                              {item.badge}
                            </span>
                          )}
                          <ArrowRight
                            className={`w-3.5 h-3.5 ${
                              isFocused ? 'text-brand' : 'text-ink-3/50'
                            }`}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>

        {/* Footer hints */}
        <div className="px-4 py-2.5 border-t border-line bg-surface-2/60 flex items-center justify-between text-[11px] text-ink-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-surface-1 border border-line font-mono text-[10px]">
                ↑↓
              </kbd>
              <span>{tr('cmd.navigate')}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-surface-1 border border-line font-mono text-[10px]">
                <CornerDownLeft className="w-2.5 h-2.5 inline" />
              </kbd>
              <span>{tr('cmd.open')}</span>
            </span>
          </div>
          <span className="inline-flex items-center gap-1">
            <kbd className="px-1.5 py-0.5 rounded bg-surface-1 border border-line font-mono text-[10px]">
              Esc
            </kbd>
            <span>{tr('cmd.close_hint')}</span>
          </span>
        </div>
      </div>
    </div>
  );
}
