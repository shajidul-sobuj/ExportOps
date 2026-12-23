'use client';
import { useLanguage } from '@/components/domain/LanguageContext';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertOctagon, AlertTriangle, CheckCircle2, Mail, RefreshCw, X } from 'lucide-react';
import { Badge, Banner, Button, Card, EmptyState } from '@/components/ui';
import { SegmentedControl } from '@/components/ui/segmented';
import FindingCard, { type DiscrepancyItem } from '@/components/domain/FindingCard';
import DiscrepancyDraftModal from '@/components/workspace/DiscrepancyDraftModal';
import { RULE_IDS } from '@/lib/discrepancies/rule-catalogue';

const SEV_ORDER: Record<string, number> = { error: 0, warning: 1, info: 2 };
const STATUS_ORDER: Record<string, number> = { open: 0, acknowledged: 1, resolved: 2 };

type StatusFilter = 'all' | 'open' | 'acknowledged' | 'resolved';

const ALL_RULE_IDS = RULE_IDS;

export default function ShipmentDiscrepanciesPanel({
  shipmentId,
  initialFindings,
  reference = 'SHIPMENT',
  buyerName = null,
  lcNumber = null,
  plannedShipDate = null,
}: {
  shipmentId: string;
  initialFindings: DiscrepancyItem[];
  reference?: string;
  buyerName?: string | null;
  lcNumber?: string | null;
  plannedShipDate?: string | null;
}) {
  const { t, tn } = useLanguage();
  const router = useRouter();
  const [findings, setFindings] = useState<DiscrepancyItem[]>(initialFindings);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(
    initialFindings.some((f) => f.status === 'open') ? 'open' : 'all'
  );
  const [selectedRuleId, setSelectedRuleId] = useState<string | null>(null);
  const [draftOpen, setDraftOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const counts = useMemo(() => {
    let openErrors = 0;
    let openWarnings = 0;
    let resolved = 0;
    for (const f of findings) {
      if (f.status === 'resolved') resolved += 1;
      else if (f.severity === 'error') openErrors += 1;
      else if (f.severity === 'warning') openWarnings += 1;
    }
    return { openErrors, openWarnings, resolved };
  }, [findings]);

  // Per-rule state for the R01–R28 disclosure grid
  const ruleStateMap = useMemo(() => {
    const map = new Map<string, 'error' | 'warning' | 'resolved' | 'pass'>();
    for (const f of findings) {
      const id = f.rule_id.toUpperCase();
      if (f.status === 'open') {
        if (f.severity === 'error') {
          map.set(id, 'error');
        } else if (map.get(id) !== 'error') {
          map.set(id, 'warning');
        }
      } else if (!map.has(id)) {
        map.set(id, 'resolved');
      }
    }
    return map;
  }, [findings]);

  const passedRulesCount = useMemo(() => {
    let flagged = 0;
    for (const state of ruleStateMap.values()) {
      if (state === 'error' || state === 'warning') flagged += 1;
    }
    return ALL_RULE_IDS.length - flagged;
  }, [ruleStateMap]);

  const sorted = useMemo(() => {
    return findings
      .filter((f) => statusFilter === 'all' || f.status === statusFilter)
      .filter((f) => !selectedRuleId || f.rule_id.toUpperCase() === selectedRuleId)
      .sort(
        (a, b) =>
          (SEV_ORDER[a.severity] ?? 9) - (SEV_ORDER[b.severity] ?? 9) ||
          (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9)
      );
  }, [findings, statusFilter, selectedRuleId]);

  async function handleRerun() {
    setError(null);
    setNotice(null);
    setRunning(true);
    try {
      const res = await fetch(`/api/shipments/${encodeURIComponent(shipmentId)}/validate`, {
        method: 'POST',
      });
      const json = (await res.json()) as {
        errors?: number;
        warnings?: number;
        infos?: number;
        error?: { message?: string };
      };
      if (!res.ok) {
        setError(json.error?.message ?? t('disc.run_failed'));
        return;
      }
      setNotice(
        t('disc.run_done', { errors: json.errors ?? 0, warnings: json.warnings ?? 0, infos: json.infos ?? 0 })
      );
      router.refresh();
    } catch {
      setError(t('disc.network_error'));
    } finally {
      setRunning(false);
    }
  }

  const flaggedRules = ALL_RULE_IDS.length - passedRulesCount;
  const openTotal = counts.openErrors + counts.openWarnings;

  return (
    <section className="space-y-4">
      <Card className="space-y-3 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {counts.openErrors > 0 && <Badge tone="err" icon={AlertOctagon}>{tn('count.errors', counts.openErrors)}</Badge>}
            {counts.openWarnings > 0 && <Badge tone="warn" icon={AlertTriangle}>{tn('count.warnings', counts.openWarnings)}</Badge>}
            {openTotal === 0 && <Badge tone="ok" icon={CheckCircle2}>{t('disc.none_open')}</Badge>}
            <span className="tabular-nums text-ink-3">
              {t('disc.rules_pass', { passed: passedRulesCount, total: ALL_RULE_IDS.length })}{counts.resolved > 0 ? t('disc.resolved_count', { count: counts.resolved }) : ''}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl
              label={t('disc.filter_label')}
              value={statusFilter}
              onChange={(v) => setStatusFilter(v)}
              options={[
                { value: 'all', label: t('filter.all'), count: findings.length },
                { value: 'open', label: t('finding.status.open'), count: findings.filter((f) => f.status === 'open').length },
                { value: 'acknowledged', label: t('finding.status.acknowledged') },
                { value: 'resolved', label: t('finding.status.resolved') },
              ]}
            />
            <Button size="sm" onClick={() => setDraftOpen(true)} disabled={openTotal === 0}>
              <Mail className="h-4 w-4" aria-hidden="true" />
              {t('disc.draft_notice')}
            </Button>
            <Button size="sm" onClick={() => void handleRerun()} loading={running}>
              {!running && <RefreshCw className="h-4 w-4" aria-hidden="true" />}
              {t('ship.rerun_checks')}
            </Button>
          </div>
        </div>
        {flaggedRules > 0 && (
          <details className="group text-xs">
            <summary className="cursor-pointer select-none rounded text-ink-3 hover:text-ink-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40">{t('disc.show_all_rules', { count: ALL_RULE_IDS.length })}</summary>
            <div className="mt-2 grid grid-cols-7 gap-1 sm:grid-cols-[repeat(14,minmax(0,1fr))]">
              {ALL_RULE_IDS.map((rid) => {
                const state = ruleStateMap.get(rid) ?? 'pass';
                const active = selectedRuleId === rid;
                return (
                  <button
                    key={rid}
                    type="button"
                    onClick={() => setSelectedRuleId(active ? null : state === 'pass' ? null : rid)}
                    aria-pressed={active}
                    title={state === 'pass' ? t('disc.rule_passing', { rule: rid }) : `${rid}: ${t(state === 'error' ? 'severity.error' : 'severity.warning')}`}
                    className={`h-7 rounded-md border font-mono text-[11px] tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 ${
                      state === 'error'
                        ? 'border-err-solid/40 bg-err-solid/10 font-semibold text-err'
                        : state === 'warning'
                          ? 'border-warn-solid/50 bg-warn-solid/15 font-semibold text-warn'
                          : 'border-line text-ink-3'
                    } ${active ? 'ring-2 ring-focus/50' : ''}`}
                  >
                    {rid}
                  </button>
                );
              })}
            </div>
          </details>
        )}
        {selectedRuleId && (
          <div className="flex items-center gap-2 text-xs text-ink-2">
            {t('disc.showing_only', { rule: selectedRuleId })}
            <button type="button" onClick={() => setSelectedRuleId(null)} className="inline-flex items-center gap-0.5 text-brand hover:underline">
              <X className="h-3 w-3" aria-hidden="true" /> {t('action.clear')}
            </button>
          </div>
        )}
      </Card>

      {error && <Banner tone="err">{error}</Banner>}
      {notice && <Banner tone="info">{notice}</Banner>}

      {findings.length === 0 ? (
        <Banner tone="ok">{t('ship.no_problems')}</Banner>
      ) : sorted.length === 0 ? (
        <Card>
          <EmptyState compact title={t('disc.no_match')} />
        </Card>
      ) : (
        <div className="space-y-3">
          {sorted.map((finding) => (
            <FindingCard
              key={finding.id}
              finding={finding}
              onStatusUpdated={(updated) => {
                setFindings((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
                router.refresh();
              }}
            />
          ))}
        </div>
      )}
      <DiscrepancyDraftModal
        open={draftOpen}
        onClose={() => setDraftOpen(false)}
        reference={reference}
        buyerName={buyerName}
        lcNumber={lcNumber}
        plannedShipDate={plannedShipDate}
        findings={findings}
      />
    </section>
  );
}
