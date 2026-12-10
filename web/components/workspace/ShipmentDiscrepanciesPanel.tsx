'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Filter,
  Grid2x2Check,
  Mail,
  RefreshCw,
  X,
} from 'lucide-react';
import FindingCard, { type DiscrepancyItem } from '@/components/domain/FindingCard';
import DiscrepancyDraftModal from '@/components/workspace/DiscrepancyDraftModal';

const SEV_ORDER: Record<string, number> = { error: 0, warning: 1, info: 2 };
const STATUS_ORDER: Record<string, number> = { open: 0, acknowledged: 1, resolved: 2 };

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
  const [statusFilter, setStatusFilter] = useState<string>('all');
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

  // Rule status lookup for the compact R01-R28 matrix (Brainie numbered map pattern)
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

  return (
    <section className="space-y-4">
      {/* Compact R01-R28 Compliance Rule Map (Brainie Numbered Matrix pattern) */}
      <div className="rounded-2xl bg-surface-1 border border-line p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-ink-1">
            <Grid2x2Check className="w-4 h-4 text-[#165144] dark:text-[#41B784]" />
            <span>28-Rule Compliance Matrix (R01–R28)</span>
            <span className="px-2 py-0.5 rounded-full bg-[#D2E3AA]/60 dark:bg-[#165144]/40 text-[#165144] dark:text-[#D2E3AA] font-mono text-[11px]">
              {passedRulesCount}/28 Clear
            </span>
          </div>
          {selectedRuleId && (
            <button
              type="button"
              onClick={() => setSelectedRuleId(null)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#165144] dark:text-[#41B784] hover:underline"
            >
              <X className="w-3 h-3" />
              <span>Clear filter ({selectedRuleId})</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
          {ALL_RULE_IDS.map((rid) => {
            const state = ruleStateMap.get(rid) ?? 'pass';
            const isSelected = selectedRuleId === rid;
            const tileClass =
              state === 'error'
                ? 'bg-[#DD5555] text-white border-[#DD5555] font-bold shadow-sm'
                : state === 'warning'
                  ? 'bg-[#EFC352] text-[#212121] border-[#EFC352] font-bold shadow-sm'
                  : state === 'resolved'
                    ? 'bg-[#D2E3AA]/70 text-[#165144] border-[#165144]/25 dark:bg-[#165144]/45 dark:text-[#D2E3AA] dark:border-[#41B784]/35 font-semibold'
                    : 'bg-surface-2/80 text-ink-3 border-line hover:border-line-strong';
            return (
              <button
                key={rid}
                type="button"
                onClick={() => setSelectedRuleId((prev) => (prev === rid ? null : rid))}
                title={`${rid}: ${state === 'pass' ? 'Clear' : state}`}
                className={`h-8 rounded-lg border text-[10px] font-mono flex items-center justify-center transition-all ${tileClass} ${
                  isSelected ? 'ring-2 ring-[#165144] dark:ring-white ring-offset-1 ring-offset-surface-1 scale-105' : ''
                }`}
              >
                {rid}
              </button>
            );
          })}
        </div>
      </div>

      {/* Filter & Action Toolbar */}
      <div className="rounded-2xl bg-surface-1 border border-line p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#DD5555]/12 border border-[#DD5555]/30 text-[#b83232] dark:text-[#FCA5A5] font-mono tabular-nums font-semibold">
              <AlertOctagon className="w-3.5 h-3.5" />
              <span>{counts.openErrors} err</span>
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EFC352]/20 border border-[#EFC352]/40 text-[#9a6b00] dark:text-[#EFC352] font-mono font-semibold">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{counts.openWarnings} warn</span>
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#D2E3AA]/55 dark:bg-[#41B784]/15 border border-[#165144]/20 text-[#165144] dark:text-[#41B784] font-mono font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{counts.resolved} resolved</span>
            </span>
          </div>

          <div className="relative flex items-center">
            <Filter className="w-3.5 h-3.5 text-ink-3 absolute left-2.5 pointer-events-none" />
            <label htmlFor="findingFilter" className="sr-only">
              Filter discrepancies by status
            </label>
            <select
              id="findingFilter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl bg-surface-2 border border-line-strong pl-8 pr-3 py-1.5 text-xs text-ink-1"
            >
              <option value="all">All ({findings.length})</option>
              <option value="open">
                Open ({findings.filter((f) => f.status === 'open').length})
              </option>
              <option value="acknowledged">
                Acknowledged ({findings.filter((f) => f.status === 'acknowledged').length})
              </option>
              <option value="resolved">
                Resolved ({findings.filter((f) => f.status === 'resolved').length})
              </option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDraftOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface-2 hover:bg-surface-1 text-ink-1 font-semibold px-3 py-2 text-xs transition-colors"
          >
            <Mail className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784]" />
            <span>Draft Amendment Notice</span>
          </button>
          <button
            type="button"
            disabled={running}
            onClick={() => void handleRerun()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612] font-semibold px-3.5 py-2 text-xs transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${running ? 'animate-spin' : ''}`} />
            <span>{running ? 'Running checks...' : 'Re-run checks'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#DD5555]/30 bg-[#DD5555]/10 px-4 py-3 text-xs text-[#b83232] dark:text-rose-200 flex items-center gap-2"
        >
          <AlertOctagon className="w-4 h-4 shrink-0 text-[#DD5555]" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-[#165144]/25 bg-[#D2E3AA]/40 dark:bg-[#165144]/30 px-4 py-3 text-xs text-[#165144] dark:text-[#D2E3AA] flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {sorted.length === 0 ? (
        <div className="rounded-2xl bg-surface-1 border border-line p-10 text-center space-y-2.5">
          <div className="w-12 h-12 rounded-2xl bg-[#D2E3AA]/60 dark:bg-[#165144]/40 flex items-center justify-center text-[#165144] dark:text-[#41B784] mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <p className="text-sm font-semibold text-ink-1">
            {selectedRuleId
              ? `Rule ${selectedRuleId} passed with no active discrepancies.`
              : 'No problems found. Documents agree with each other and with the LC.'}
          </p>
          <p className="text-xs text-ink-3">
            Deterministic rules R01–R28 re-run automatically whenever you confirm a document.
          </p>
        </div>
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
