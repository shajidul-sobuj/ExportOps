'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Filter,
  RefreshCw,
} from 'lucide-react';
import FindingCard, { type DiscrepancyItem } from '@/components/domain/FindingCard';

const SEV_ORDER: Record<string, number> = { error: 0, warning: 1, info: 2 };
const STATUS_ORDER: Record<string, number> = { open: 0, acknowledged: 1, resolved: 2 };

export default function ShipmentDiscrepanciesPanel({
  shipmentId,
  initialFindings,
}: {
  shipmentId: string;
  initialFindings: DiscrepancyItem[];
}) {
  const router = useRouter();
  const [findings, setFindings] = useState<DiscrepancyItem[]>(initialFindings);
  const [statusFilter, setStatusFilter] = useState<string>('all');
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

  const sorted = useMemo(() => {
    return findings
      .filter((f) => statusFilter === 'all' || f.status === statusFilter)
      .sort(
        (a, b) =>
          (SEV_ORDER[a.severity] ?? 9) - (SEV_ORDER[b.severity] ?? 9) ||
          (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9)
      );
  }, [findings, statusFilter]);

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
      <div className="rounded-xl bg-surface-1 border border-line p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 font-mono">
              <AlertOctagon className="w-3.5 h-3.5" />
              <span>{counts.openErrors} err</span>
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 font-mono">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{counts.openWarnings} warn</span>
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 font-mono">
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
              className="rounded-lg bg-surface-2 border border-line-strong pl-8 pr-3 py-1.5 text-xs text-ink-1"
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

        <button
          type="button"
          disabled={running}
          onClick={() => void handleRerun()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 px-3.5 py-2 text-xs font-medium text-emerald-200 transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${running ? 'animate-spin' : ''}`} />
          <span>{running ? 'Running checks...' : 'Re-run checks'}</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200 flex items-center gap-2"
        >
          <AlertOctagon className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{notice}</span>
        </div>
      )}

      {sorted.length === 0 ? (
        <div className="rounded-2xl bg-surface-1 border border-line p-10 text-center space-y-2.5">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <p className="text-sm font-semibold text-ink-1">
            No problems found. Documents agree with each other and with the LC.
          </p>
          <p className="text-xs text-ink-3">
            Deterministic rules R01–R23 re-run automatically whenever you confirm a document.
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
    </section>
  );
}
