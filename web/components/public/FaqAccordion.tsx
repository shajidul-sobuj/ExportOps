'use client';

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronDown, Mail, Minus, Plus } from 'lucide-react';
import { LANDING_FAQS, resolveFaqIdFromHash, ruleHelpHref, type FaqItem } from '@/lib/faq-data';
import { RULE_TITLES } from '@/lib/discrepancies/rule-help';

/** Topic groups for the rule links; any rule not listed falls into "Other". */
const RULE_GROUPS: ReadonlyArray<{ label: string; ids: readonly string[] }> = [
  { label: 'Amounts and currency', ids: ['R01', 'R02', 'R03', 'R16', 'R17'] },
  { label: 'Dates', ids: ['R04', 'R05', 'R06', 'R22', 'R24'] },
  { label: 'Parties', ids: ['R07', 'R08', 'R15'] },
  { label: 'References', ids: ['R09', 'R12', 'R14'] },
  { label: 'Terms and ports', ids: ['R10', 'R11', 'R25'] },
  { label: 'Quantities and weights', ids: ['R13', 'R18', 'R19', 'R20', 'R26'] },
  { label: 'Documents', ids: ['R21', 'R23', 'R27', 'R28'] },
];

function groupRules(ids: readonly string[]) {
  const wanted = new Set(ids);
  const groups = RULE_GROUPS.map((g) => ({ label: g.label, ids: g.ids.filter((id) => wanted.has(id)) }));
  const grouped = new Set(RULE_GROUPS.flatMap((g) => g.ids));
  const other = ids.filter((id) => !grouped.has(id));
  if (other.length) groups.push({ label: 'Other', ids: other });
  return groups.filter((g) => g.ids.length > 0);
}

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

interface FaqRowProps {
  item: FaqItem;
  isOpen: boolean;
  onToggle: (id: string) => void;
  onReveal: (id: string) => void;
}

function FaqRow({ item, isOpen, onToggle, onReveal }: FaqRowProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const triggerId = `faq-trigger-${item.id}`;
  const panelId = `faq-panel-${item.id}`;

  // Manage `hidden="until-found"` imperatively so React 19 does not coerce it to boolean `hidden=""`,
  // while keeping answers in the HTML from the start and readable in non-supporting browsers.
  useIsomorphicLayoutEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    if (isOpen) {
      el.removeAttribute('hidden');
    } else {
      el.setAttribute('hidden', 'until-found');
    }
  }, [isOpen]);

  // Sync React state (aria-expanded, + / − icon, open border) when find-in-page reveals a closed answer.
  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    const handleBeforeMatch = () => {
      onReveal(item.id);
    };
    el.addEventListener('beforematch', handleBeforeMatch);
    return () => {
      el.removeEventListener('beforematch', handleBeforeMatch);
    };
  }, [item.id, onReveal]);

  return (
    <div
      id={item.id}
      className={`scroll-mt-24 rounded-xl border transition-colors ${
        isOpen
          ? 'bg-surface-1 border-[#165144] dark:border-[#41B784] shadow-sm'
          : 'bg-surface-1 border-line hover:border-line-strong'
      }`}
    >
      <h3 className="m-0">
        <button
          type="button"
          id={triggerId}
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={() => onToggle(item.id)}
          className="w-full min-h-[56px] px-5 py-4 flex items-center gap-3.5 text-left rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165144]/40 dark:focus-visible:ring-[#41B784]/45"
        >
          <span
            aria-hidden="true"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#165144]/10 dark:bg-[#41B784]/15 font-mono text-xs font-bold text-[#165144] dark:text-[#41B784]"
          >
            Q
          </span>
          <span className="flex-1 font-sans text-sm sm:text-[15px]/[1.45] font-semibold tracking-normal text-ink-1">
            {item.question}
          </span>
          <span
            aria-hidden="true"
            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors ${
              isOpen
                ? 'border-[#165144]/35 dark:border-[#41B784]/40 bg-[#165144]/10 dark:bg-[#41B784]/15 text-[#165144] dark:text-[#41B784]'
                : 'border-line bg-surface-2 text-ink-2'
            }`}
          >
            {isOpen ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          </span>
        </button>
      </h3>

      {/* Block-level answer region (never display:none / contents / inline when hidden="until-found") */}
      <div
        ref={panelRef}
        id={panelId}
        role="region"
        aria-labelledby={triggerId}
        hidden={!isOpen}
        className="block"
      >
        <div className="mx-5 border-t border-line py-4 flex items-start gap-3.5">
          <span
            aria-hidden="true"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface-2 border border-line font-mono text-xs font-bold text-ink-2 mt-0.5"
          >
            A
          </span>
          <div className="flex-1 min-w-0 space-y-3">
            <p className="text-sm text-ink-2 leading-relaxed">{item.answer}</p>
            {item.relatedRules && item.relatedRules.length > 0 && (
              <details className="group/rules rounded-xl border border-line bg-canvas overflow-hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-2.5 text-xs font-semibold text-ink-1 hover:bg-surface-2/60 transition-colors [&::-webkit-details-marker]:hidden">
                  <span className="inline-flex items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold text-[#165144] dark:text-[#41B784]">
                      R01–R28
                    </span>
                    <span>Jump to any of the {item.relatedRules.length} compliance rules</span>
                  </span>
                  <ChevronDown
                    className="h-4 w-4 shrink-0 text-ink-3 transition-transform duration-200 group-open/rules:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <nav
                  aria-label={`Jump to a rule (${item.relatedRules.length} rules)`}
                  className="border-t border-line divide-y divide-line"
                >
                  {groupRules(item.relatedRules).map((group) => (
                    <div key={group.label} className="grid gap-2 px-4 py-3 sm:grid-cols-[9.5rem_1fr] sm:gap-4">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-ink-3 sm:pt-1">
                        {group.label}
                      </p>
                      <ul className="m-0 grid list-none grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 p-0">
                        {group.ids.map((ruleId) => {
                          const title = RULE_TITLES[ruleId];
                          return (
                            <li key={ruleId} className="min-w-0">
                              <Link
                                href={ruleHelpHref(ruleId)}
                                className="group inline-flex max-w-full items-baseline gap-1.5 rounded py-0.5 text-[13px] text-ink-2 hover:text-ink-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165144]/40 dark:focus-visible:ring-[#41B784]/45"
                              >
                                <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-[#165144] dark:text-[#41B784]">
                                  {ruleId}
                                </span>
                                {title && <span className="sr-only">: </span>}
                                <span className="truncate underline-offset-4 group-hover:underline" title={title}>
                                  {title ?? ruleId}
                                </span>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                </nav>
              </details>
            )}
            {item.relatedLink && (
              <Link
                href={item.relatedLink.href}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#165144] dark:text-[#41B784] hover:underline underline-offset-4"
              >
                <span>{item.relatedLink.label}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export interface FaqAccordionProps {
  items?: readonly FaqItem[];
  heading?: string;
  lead?: string;
  supportEmail?: string;
  responseTime?: string;
  defaultOpenIds?: string[];
}

export default function FaqAccordion({
  items = LANDING_FAQS,
  heading = 'FAQ',
  lead = 'Clear answers on pre-shipment compliance checks, English & বাংলা OCR, privacy, and billing.',
  supportEmail,
  responseTime = 'We typically reply within 1 business day (Sun–Thu, Asia/Dhaka).',
  defaultOpenIds,
}: FaqAccordionProps) {
  const [openIds, setOpenIds] = useState<string[]>(() => {
    if (defaultOpenIds) return defaultOpenIds;
    return items.length > 0 ? [items[0].id] : [];
  });

  const openById = useCallback((id: string) => {
    setOpenIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  const toggleById = useCallback((id: string) => {
    setOpenIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }, []);

  // Open the matching question when loaded with a URL fragment (e.g. #data-privacy) or on hashchange.
  useEffect(() => {
    const syncFromHash = (shouldScroll: boolean) => {
      const matchedId = resolveFaqIdFromHash(window.location.hash, items);
      if (!matchedId) return;
      setOpenIds((prev) => (prev.includes(matchedId) ? prev : [...prev, matchedId]));
      if (shouldScroll) {
        window.requestAnimationFrame(() => {
          document.getElementById(matchedId)?.scrollIntoView({ block: 'start' });
        });
      }
    };

    syncFromHash(true);
    const onHashChange = () => syncFromHash(true);
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [items]);

  const allOpen = items.length > 0 && items.every((item) => openIds.includes(item.id));

  const handleToggleAll = () => {
    if (allOpen) {
      setOpenIds([]);
    } else {
      setOpenIds(items.map((item) => item.id));
    }
  };

  return (
    <div className="max-w-[840px] mx-auto space-y-6">
      {/* Section heading + one-line lead + "Open all" / "Close all" at bottom right */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="space-y-2 max-w-xl">
          <h2
            id="faq-heading"
            className="text-[1.875rem]/[1.18] sm:text-[2.25rem]/[1.16] font-bold font-display tracking-[-0.02em] text-ink-1"
          >
            {heading}
          </h2>
          <p className="text-[0.9375rem]/[1.65] sm:text-base/[1.65] text-ink-2">
            {lead.includes('বাংলা') ? (
              <>
                {lead.split('বাংলা')[0]}
                <span lang="bn" className="font-bengali leading-relaxed">বাংলা</span>
                {lead.split('বাংলা').slice(1).join('বাংলা')}
              </>
            ) : (
              lead
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={handleToggleAll}
          className="inline-flex items-center justify-center gap-1.5 self-start sm:self-end shrink-0 h-9 px-3.5 rounded-xl border border-line-strong bg-canvas hover:bg-surface-2 text-xs font-semibold text-ink-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165144]/40 dark:focus-visible:ring-[#41B784]/45"
        >
          {allOpen ? (
            <>
              <Minus className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784]" aria-hidden="true" />
              <span>Close all</span>
            </>
          ) : (
            <>
              <Plus className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784]" aria-hidden="true" />
              <span>Open all</span>
            </>
          )}
        </button>
      </div>

      {/* Accordion question list (~840px wide, centered) */}
      <div className="space-y-3">
        {items.map((item) => (
          <FaqRow
            key={item.id}
            item={item}
            isOpen={openIds.includes(item.id)}
            onToggle={toggleById}
            onReveal={openById}
          />
        ))}
      </div>

      {/* "Still need help?" footer bar with contact CTA and expected response time */}
      <div className="rounded-2xl border border-line bg-canvas p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-base font-bold font-display text-ink-1">Still need help?</h3>
          <p className="text-sm text-ink-2 leading-relaxed">
            Questions about an LC format, Bengali scan quality, or team onboarding? {responseTime}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {supportEmail ? (
            <a
              href={`mailto:${supportEmail}?subject=${encodeURIComponent('ExportOps question')}`}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0B1612] font-semibold text-sm h-11 px-5 transition-colors"
            >
              <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Contact support</span>
            </a>
          ) : (
            <Link
              href="/help"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0B1612] font-semibold text-sm h-11 px-5 transition-colors"
            >
              <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Contact support</span>
            </Link>
          )}
          <Link
            href="/help"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-line-strong bg-surface-1 hover:bg-surface-2 text-ink-1 font-medium text-sm h-11 px-4 transition-colors"
          >
            <span>Help Center</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
