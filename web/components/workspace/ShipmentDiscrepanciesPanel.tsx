'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertOctagon, AlertTriangle, CheckCircle2, Mail, RefreshCw, X } from 'lucide-react';
import { Badge, Banner, Button, Card, EmptyState } from '@/components/ui';
import { SegmentedControl } from '@/components/ui/segmented';
import FindingCard, { type DiscrepancyItem } from '@/components/domain/FindingCard';
import DiscrepancyDraftModal from '@/components/workspace/DiscrepancyDraftModal';

const SEV_ORDER: Record<string, number> = { error: 0, warning: 1, info: 2 };
const STATUS_ORDER: Record<string, number> = { open: 0, acknowledged: 1, resolved: 2 };

type StatusFilter = 'all' | 'open' | 'acknowledged' | 'resolved';

const ALL_RULE_IDS = Array.from({ length: 28 }, (_, i) => `R${String(i + 1).padStart(2, '0')}`);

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
        setError(json.error?.message ?? 'Could not run discrepancy checks.');
        return;
      }
      setNotice(
        `Checks complete: ${json.errors ?? 0} error(s), ${json.warnings ?? 0} warning(s), ${json.infos ?? 0} info.`
      );
      router.refresh();
    } catch {
      setError('Network error while running checks.');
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
            {counts.openErrors > 0 && <Badge tone="err" icon={AlertOctagon}>{counts.openErrors} error{counts.openErrors === 1 ? '' : 's'}</Badge>}
            {counts.openWarnings > 0 && <Badge tone="warn" icon={AlertTriangle}>{counts.openWarnings} warning{counts.openWarnings === 1 ? '' : 's'}</Badge>}
            {openTotal === 0 && <Badge tone="ok" icon={CheckCircle2}>No open findings</Badge>}
            <span className="text-ink-3">
              {passedRulesCount} of {ALL_RULE_IDS.length} rules pass{counts.resolved > 0 ? ` · ${counts.resolved} resolved` : ''}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl
              label="Filter findings by status"
              value={statusFilter}
              onChange={(v) => setStatusFilter(v)}
              options={[
                { value: 'all', label: 'All', count: findings.length },
                { value: 'open', label: 'Open', count: findings.filter((f) => f.status === 'open').length },
                { value: 'acknowledged', label: 'Acknowledged' },
                { value: 'resolved', label: 'Resolved' },
              ]}
            />
            <Button size="sm" onClick={() => setDraftOpen(true)} disabled={openTotal === 0}>
              <Mail className="h-4 w-4" aria-hidden="true" />
              Draft notice
            </Button>
            <Button size="sm" onClick={() => void handleRerun()} loading={running}>
              {!running && <RefreshCw className="h-4 w-4" aria-hidden="true" />}
              Re-run checks
            </Button>
          </div>
        </div>
        {flaggedRules > 0 && (
          <details className="group text-xs">
            <summary className="cursor-pointer select-none text-ink-3 hover:text-ink-1">Show all {ALL_RULE_IDS.length} rules</summary>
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
                    title={state === 'pass' ? `${rid}: passing` : `${rid}: ${state}`}
                    className={`h-7 rounded-md border font-mono text-[11px] tabular-nums transition-colors ${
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
            Showing <span className="font-mono">{selectedRuleId}</span> only
            <button type="button" onClick={() => setSelectedRuleId(null)} className="inline-flex items-center gap-0.5 text-brand hover:underline">
              <X className="h-3 w-3" aria-hidden="true" /> Clear
            </button>
          </div>
        )}
      </Card>

      {error && <Banner tone="err">{error}</Banner>}
      {notice && <Banner tone="info">{notice}</Banner>}

      {findings.length === 0 ? (
        <Banner tone="ok">No problems found. Documents agree with each other and with the LC.</Banner>
      ) : sorted.length === 0 ? (
        <Card>
          <EmptyState compact title="No findings match this filter." />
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
