'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, RefreshCw } from 'lucide-react';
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <label htmlFor="findingFilter" className="text-xs text-ink-3">
            Status:
          </label>
          <select
            id="findingFilter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg bg-surface-1 border border-line-strong px-3 py-1.5 text-xs text-ink-1"
          >
            <option value="all">All ({findings.length})</option>
            <option value="open">Open ({findings.filter((f) => f.status === 'open').length})</option>
            <option value="acknowledged">
              Acknowledged ({findings.filter((f) => f.status === 'acknowledged').length})
            </option>
            <option value="resolved">
              Resolved ({findings.filter((f) => f.status === 'resolved').length})
            </option>
          </select>
        </div>

        <button
          type="button"
          disabled={running}
          onClick={() => void handleRerun()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface-2 hover:bg-white/[0.06] px-3.5 py-2 text-xs font-medium text-ink-1"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${running ? 'animate-spin' : ''}`} />
          <span>{running ? 'Running checks...' : 'Re-run checks'}</span>
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}

      {notice && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
          {notice}
        </div>
      )}

      {sorted.length === 0 ? (
        <div className="rounded-2xl bg-surface-1 border border-line p-8 text-center space-y-2">
          <CheckCircle2 className="w-7 h-7 text-emerald-400 mx-auto" />
          <p className="text-sm font-medium text-ink-1">
            No problems found. Documents agree with each other and with the LC.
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
