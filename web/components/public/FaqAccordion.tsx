'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronDown, Mail, Minus, Plus } from 'lucide-react';
import { LANDING_FAQS, resolveFaqIdFromHash, ruleHelpHref, type FaqItem } from '@/lib/faq-data';
import { RULE_TITLES } from '@/lib/discrepancies/rule-help';
import { useLanguage } from '@/components/domain/LanguageContext';
import type { MessageKey } from '@/lib/i18n/translations';

/** Topic groups for the rule links; any rule not listed falls into "Other". */
const RULE_GROUPS: ReadonlyArray<{ labelKey: MessageKey; ids: readonly string[] }> = [
  { labelKey: 'faq.rule_group_amounts', ids: ['R01', 'R02', 'R03', 'R16', 'R17'] },
  { labelKey: 'faq.rule_group_dates', ids: ['R04', 'R05', 'R06', 'R22', 'R24'] },
  { labelKey: 'faq.rule_group_parties', ids: ['R07', 'R08', 'R15'] },
  { labelKey: 'faq.rule_group_references', ids: ['R09', 'R12', 'R14'] },
  { labelKey: 'faq.rule_group_terms', ids: ['R10', 'R11', 'R25'] },
  { labelKey: 'faq.rule_group_quantities', ids: ['R13', 'R18', 'R19', 'R20', 'R26'] },
  { labelKey: 'faq.rule_group_documents', ids: ['R21', 'R23', 'R27', 'R28'] },
];

function groupRules(ids: readonly string[]) {
  const wanted = new Set(ids);
  const groups = RULE_GROUPS.map((g) => ({
    labelKey: g.labelKey,
    ids: g.ids.filter((id) => wanted.has(id)),
  }));
  const grouped = new Set(RULE_GROUPS.flatMap((g) => g.ids));
  const other = ids.filter((id) => !grouped.has(id));
  if (other.length) groups.push({ labelKey: 'faq.rule_group_other', ids: other });
  return groups.filter((g) => g.ids.length > 0);
}

/** Wrap inline Bengali script runs inside English copy so they get the Bengali font. */
function withBangla(text: string, isBnLocale: boolean) {
  if (isBnLocale) return text;
  if (!/[\u0980-\u09FF]/.test(text)) return text;
  return text.split(/([\u0980-\u09FF]+(?:[\s,()]*[\u0980-\u09FF]+)*)/).map((part, i) =>
    /[\u0980-\u09FF]/.test(part) ? (
      <span key={i} lang="bn" className="font-bengali leading-relaxed">
        {part}
      </span>
    ) : (
      part
    ),
  );
}

interface FaqRowProps {
  item: FaqItem;
  isOpen: boolean;
  onToggle: (id: string) => void;
}

function FaqRow({ item, isOpen, onToggle }: FaqRowProps) {
  const { t, locale } = useLanguage();
  const isBn = locale === 'bn';
  const bn = isBn ? 'font-bengali leading-relaxed' : '';
  const triggerId = `faq-trigger-${item.id}`;
  const panelId = `faq-panel-${item.id}`;

  return (
    <div id={item.id} className="scroll-mt-24">
      <h3 className="m-0">
        <button
          type="button"
          id={triggerId}
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={() => onToggle(item.id)}
          className="faq-row-trigger w-full min-h-[60px] px-5 sm:px-7 py-5 flex items-center justify-between gap-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus"
        >
          <span
            className={`flex-1 min-w-0 font-sans text-[15px] sm:text-base font-semibold leading-[1.45] tracking-normal text-ink-1 ${bn}`}
          >
            {withBangla(item.question, isBn)}
          </span>
          <span
            aria-hidden="true"
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors duration-200 ${
              isOpen
                ? 'border-brand/40 bg-brand-soft text-brand'
                : 'border-line-strong bg-canvas text-ink-2'
            }`}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 14 14"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <line x1="2.5" y1="7" x2="11.5" y2="7" />
              <line className="faq-plus-v" x1="7" y1="2.5" x2="7" y2="11.5" />
            </svg>
          </span>
        </button>
      </h3>

      <div
        id={panelId}
        role="region"
        aria-labelledby={triggerId}
        aria-hidden={!isOpen}
        data-open={isOpen ? 'true' : undefined}
        className="faq-panel"
      >
        <div className="faq-panel-inner">
          <div className="faq-panel-body px-5 sm:px-7 pb-6 pt-0 space-y-4">
            <p className={`text-sm sm:text-[15px] text-ink-2 leading-[1.7] max-w-[74ch] ${bn}`}>
              {withBangla(item.answer, isBn)}
            </p>

            {item.relatedRules && item.relatedRules.length > 0 && (
              <details className="group/rules rounded-2xl border border-line bg-canvas overflow-hidden">
                <summary
                  tabIndex={isOpen ? undefined : -1}
                  className={`flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-xs font-semibold text-ink-1 transition-colors hover:bg-surface-2/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus [&::-webkit-details-marker]:hidden ${bn}`}
                >
                  <span className="inline-flex flex-wrap items-center gap-2 min-w-0">
                    <span className="font-mono text-[11px] font-semibold tabular-nums text-brand">
                      R01–R28
                    </span>
                    <span className="tabular-nums">
                      {t('faq.rules_summary', { count: item.relatedRules.length })}
                    </span>
                  </span>
                  <ChevronDown
                    className="h-4 w-4 shrink-0 text-ink-3 transition-transform duration-200 group-open/rules:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <nav
                  aria-label={t('faq.rules_nav_aria', { count: item.relatedRules.length })}
                  className="border-t border-line divide-y divide-line"
                >
                  {groupRules(item.relatedRules).map((group) => (
                    <div
                      key={group.labelKey}
                      className="grid gap-2 px-4 py-3 sm:grid-cols-[10rem_1fr] sm:gap-4"
                    >
                      <p
                        className={`text-[11px] font-semibold uppercase tracking-[0.04em] text-ink-3 sm:pt-1 ${bn}`}
                      >
                        {t(group.labelKey)}
                      </p>
                      <ul className="m-0 grid list-none grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 p-0">
                        {group.ids.map((ruleId) => {
                          const title = RULE_TITLES[ruleId];
                          return (
                            <li key={ruleId} className="min-w-0">
                              <Link
                                href={ruleHelpHref(ruleId)}
                                tabIndex={isOpen ? undefined : -1}
                                className="group inline-flex max-w-full items-baseline gap-1.5 rounded py-0.5 text-[13px] text-ink-2 hover:text-ink-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                              >
                                <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-brand">
                                  {ruleId}
                                </span>
                                {title && <span className="sr-only">: </span>}
                                <span
                                  className="truncate underline-offset-4 group-hover:underline"
                                  title={title}
                                >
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
              <div>
                <Link
                  href={item.relatedLink.href}
                  tabIndex={isOpen ? undefined : -1}
                  className={`inline-flex items-center gap-1.5 rounded-sm text-xs sm:text-sm font-semibold text-brand hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${bn}`}
                >
                  <span>{withBangla(item.relatedLink.label, isBn)}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export interface FaqAccordionProps {
  items?: readonly FaqItem[];
  kicker?: string;
  heading?: string;
  accent?: string;
  lead?: string;
  showHeader?: boolean;
  showFooter?: boolean;
  supportEmail?: string;
  responseTime?: string;
  defaultOpenIds?: string[];
  maxWidthClass?: string;
}

export default function FaqAccordion({
  items = LANDING_FAQS,
  kicker,
  heading,
  accent,
  lead,
  showHeader = true,
  showFooter = true,
  supportEmail,
  responseTime,
  defaultOpenIds,
  maxWidthClass = 'max-w-[960px] mx-auto',
}: FaqAccordionProps) {
  const { t, tn, locale } = useLanguage();
  const isBn = locale === 'bn';
  const bn = isBn ? 'font-bengali leading-relaxed' : '';

  const resolvedKicker = kicker ?? t('landing.faq_kicker');
  const resolvedHeading = heading ?? t('landing.faq_h2_prefix');
  const resolvedAccent = accent ?? t('landing.faq_h2_accent');
  const resolvedLead = lead ?? t('landing.faq_lead');
  const resolvedResponseTime = responseTime ?? t('faq.response_time');

  const [openIds, setOpenIds] = useState<string[]>(() => {
    if (defaultOpenIds) return defaultOpenIds;
    return items.length > 0 ? [items[0].id] : [];
  });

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

  const toggleAllButton = (
    <button
      type="button"
      onClick={handleToggleAll}
      className={`landing-btn landing-btn-surface inline-flex items-center justify-center gap-1.5 self-start sm:self-end shrink-0 h-10 px-4 rounded-xl border border-line-strong bg-surface-1 text-xs font-semibold text-ink-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${bn}`}
    >
      {allOpen ? (
        <>
          <Minus className="w-3.5 h-3.5 text-brand shrink-0" aria-hidden="true" />
          <span>{t('faq.close_all')}</span>
        </>
      ) : (
        <>
          <Plus className="w-3.5 h-3.5 text-brand shrink-0" aria-hidden="true" />
          <span>{t('faq.open_all')}</span>
        </>
      )}
    </button>
  );

  return (
    <div className={`${maxWidthClass} space-y-8`}>
      {showHeader ? (
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6">
          <div className="flex flex-col gap-3.5 max-w-[680px]">
            {resolvedKicker && (
              <div className={`font-mono text-xs tracking-[2px] text-sage uppercase ${bn}`}>
                {resolvedKicker}
              </div>
            )}
            <h2
              id="faq-heading"
              className={`m-0 font-grotesk font-bold text-[32px] sm:text-[48px] leading-[1.08] tracking-[-1.5px] text-ink-1 text-balance ${bn}`}
            >
              {resolvedHeading}{' '}
              {resolvedAccent && (
                <span className="font-serif-accent italic font-normal text-[1.12em] tracking-[-0.5px] text-brand">
                  {resolvedAccent}
                </span>
              )}
            </h2>
            {resolvedLead && (
              <p className={`m-0 text-base sm:text-[17px] leading-[1.6] text-ink-2 ${bn}`}>
                {withBangla(resolvedLead, isBn)}
              </p>
            )}
          </div>
          {toggleAllButton}
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className={`font-mono text-xs tracking-[1.5px] uppercase text-ink-3 tabular-nums ${bn}`}>
            {tn('faq.count', items.length)}
          </p>
          {toggleAllButton}
        </div>
      )}

      {/* Single rounded-[24px] bordered list with hairline dividers */}
      <div className="rounded-[24px] border border-line bg-surface-1 divide-y divide-line overflow-hidden landing-card-shadow">
        {items.map((item) => (
          <FaqRow
            key={item.id}
            item={item}
            isOpen={openIds.includes(item.id)}
            onToggle={toggleById}
          />
        ))}
      </div>

      {/* "Still need help?" footer bar */}
      {showFooter && (
        <div className="rounded-[24px] border border-line-strong bg-surface-1 px-6 sm:px-8 py-6 sm:py-7 flex flex-col md:flex-row md:items-center md:justify-between gap-5 landing-card-shadow">
          <div className="space-y-1.5 min-w-0">
            <h3 className={`text-lg font-bold font-grotesk tracking-[-0.3px] text-ink-1 ${bn}`}>
              {t('faq.still_need_help')}
            </h3>
            <p className={`text-sm sm:text-[15px] text-ink-2 leading-relaxed ${bn}`}>
              {t('faq.still_need_help_body', { responseTime: resolvedResponseTime })}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {supportEmail ? (
              <a
                href={`mailto:${supportEmail}?subject=${encodeURIComponent('ExportOps question')}`}
                className={`landing-btn landing-btn-primary inline-flex items-center justify-center gap-2 rounded-xl bg-brand text-brand-fg font-semibold text-sm h-11 px-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${bn}`}
              >
                <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t('faq.contact_support')}</span>
              </a>
            ) : (
              <Link
                href="/help"
                className={`landing-btn landing-btn-primary inline-flex items-center justify-center gap-2 rounded-xl bg-brand text-brand-fg font-semibold text-sm h-11 px-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${bn}`}
              >
                <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t('faq.contact_support')}</span>
              </Link>
            )}
            <Link
              href="/help"
              className={`landing-btn landing-btn-secondary inline-flex items-center justify-center gap-1.5 rounded-xl border border-line-strong bg-canvas text-ink-1 font-medium text-sm h-11 px-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${bn}`}
            >
              <span>{t('faq.help_center')}</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
