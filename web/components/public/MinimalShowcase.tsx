'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { FileCheck2, Globe2, LayoutDashboard, ShieldCheck } from 'lucide-react';
import HeroSimulator from '@/components/public/HeroSimulator';
import ProductTour from '@/components/public/ProductTour';
import RuleCatalogueExplorer from '@/components/public/RuleCatalogueExplorer';
import { LazyExportRouteMap as ExportRouteMap } from '@/components/workspace/LazyMaps';

type TabKey = 'simulator' | 'corridor' | 'workspace' | 'rules';

const TABS: {
  id: TabKey;
  label: string;
  caption: string;
  icon: React.ComponentType<{ className?: string }>;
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
  const prefersReduced = useReducedMotion();
  const activeTab = TABS.find((t) => t.id === active) ?? TABS[0];

  return (
    <div className="space-y-8">
      {/* Minimal Centered Pill Tab Switcher with Framer Motion spring indicator */}
      <div className="flex flex-col items-center gap-3 text-center">
        <div
          role="tablist"
          aria-label="ExportOps interactive product preview"
          className="inline-flex flex-wrap items-center justify-center gap-1 p-1.5 rounded-2xl bg-surface-2 border border-line"
        >
          {TABS.map((tab) => {
            const isSelected = tab.id === active;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={isSelected}
                onClick={() => setActive(tab.id)}
                className={`relative px-4 py-2 rounded-xl text-xs font-semibold transition-colors inline-flex items-center gap-1.5 ${
                  isSelected
                    ? 'text-white dark:text-[#0b1612]'
                    : 'text-ink-3 hover:text-ink-1'
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="minimalShowcasePill"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-[#165144] dark:bg-[#41B784] shadow-sm"
                  />
                )}
                <Icon className="w-3.5 h-3.5 relative z-10" />
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <p className="text-xs sm:text-sm text-ink-3 max-w-xl">{activeTab.caption}</p>
      </div>

      {/* Smooth Crossfade Panel */}
      <div className="min-h-[380px]">
        <AnimatePresence mode="wait">
          <motion.div
            key={active}
            initial={prefersReduced ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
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
