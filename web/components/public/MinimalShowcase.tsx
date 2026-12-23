'use client';

import React, { useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { FileCheck2, Globe2, LayoutDashboard, ShieldCheck } from 'lucide-react';
import HeroSimulator from '@/components/public/HeroSimulator';
import ProductTour from '@/components/public/ProductTour';
import RuleCatalogueExplorer from '@/components/public/RuleCatalogueExplorer';
import ExportRouteMap from '@/components/workspace/ExportRouteMap';
import { useHydratedReducedMotion } from '@/lib/hooks/use-hydrated-reduced-motion';

type TabKey = 'simulator' | 'corridor' | 'workspace' | 'rules';

const TABS: {
  id: TabKey;
  label: string;
  caption: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}[] = [
  {
    id: 'simulator',
    label: 'Live Check',
    caption: 'Toggle Before Fix vs After Fix on a sample garment invoice against LC-2026-0457 (+5%).',
    icon: FileCheck2,
  },
  {
    id: 'corridor',
    label: 'Global Corridor',
    caption: 'Track Bangladesh RMG shipments from Chattogram & Mongla to EU, UK, and US buyer ports.',
    icon: Globe2,
  },
  {
    id: 'workspace',
    label: 'Workspace Tour',
    caption: 'Preview the Control Tower, Review Studio, 28-Rule Discrepancies, and BondIQ Ledger.',
    icon: LayoutDashboard,
  },
  {
    id: 'rules',
    label: 'All 28 Rules',
    caption: 'Deterministic cross-document checks across Invoice, Packing List, LC, B/L, and UD.',
    icon: ShieldCheck,
  },
];

export default function MinimalShowcase() {
  const [active, setActive] = useState<TabKey>('simulator');
  const prefersReduced = useHydratedReducedMotion();
  const baseId = useId();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const activeTab = TABS.find((t) => t.id === active) ?? TABS[0];

  function handleTabKeyDown(e: React.KeyboardEvent<HTMLButtonElement>, idx: number) {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = TABS.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      setActive(TABS[nextIdx].id);
      tabRefs.current[nextIdx]?.focus();
    }
  }

  return (
    <div className="space-y-8">
      {/* Minimal Centered Pill Tab Switcher */}
      <div className="flex flex-col items-center gap-3 text-center">
        <div
          role="tablist"
          aria-label="ExportOps interactive product preview"
          className="inline-flex flex-wrap items-center justify-center gap-1 p-1.5 rounded-2xl bg-surface-2 border border-line"
        >
          {TABS.map((tab, idx) => {
            const isSelected = tab.id === active;
            const Icon = tab.icon;
            const tabId = `${baseId}-tab-${tab.id}`;
            const panelId = `${baseId}-panel-${tab.id}`;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                id={tabId}
                role="tab"
                type="button"
                aria-selected={isSelected}
                aria-controls={panelId}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => setActive(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={`relative px-4 py-2 rounded-xl text-xs font-semibold transition-colors inline-flex items-center gap-1.5 ${
                  isSelected
                    ? 'text-brand-fg'
                    : 'text-ink-3 hover:text-ink-1'
                }`}
              >
                {isSelected &&
                  (prefersReduced ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 rounded-xl bg-brand shadow-sm"
                    />
                  ) : (
                    <motion.span
                      aria-hidden="true"
                      layoutId="minimalShowcasePill"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-brand shadow-sm"
                    />
                  ))}
                <Icon className="w-3.5 h-3.5 relative z-10" aria-hidden={true} />
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <p className="text-xs sm:text-sm text-ink-3 max-w-xl">{activeTab.caption}</p>
      </div>

      {/* Smooth Crossfade Panel (instant under prefers-reduced-motion) */}
      <div
        id={`${baseId}-panel-${active}`}
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-${active}`}
        tabIndex={0}
        className="min-h-[380px] focus-visible:outline-none"
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={active}
            initial={prefersReduced ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -6 }}
            transition={
              prefersReduced
                ? { duration: 0 }
                : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
            }
          >
            {active === 'simulator' && <HeroSimulator />}

            {active === 'corridor' && (
              <div className="space-y-3">
                <ExportRouteMap
                  portOfLoading="Chattogram, Bangladesh"
                  portOfDischarge="Hamburg, Germany"
                  status="ready_to_ship"
                  openErrors={0}
                  reference="SAMPLE-SHIP-001"
                  daysLeft={6}
                />
                <p className="text-center text-[11px] text-ink-3 font-mono">
                  Sample corridor preview · Natural Earth vector projection with geodesic route &amp; zoom
                </p>
              </div>
            )}

            {active === 'workspace' && <ProductTour />}

            {active === 'rules' && <RuleCatalogueExplorer />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
