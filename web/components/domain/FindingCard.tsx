'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';

export interface DiscrepancyItem {
  id: string;
  rule_id: string;
  severity: 'error' | 'warning' | 'info';
  title: string;
  detail: string | null;
  doc_a: string | null;
  field_a: string | null;
  value_a: string | null;
  doc_b: string | null;
  field_b: string | null;
  value_b: string | null;
  status: 'open' | 'acknowledged' | 'resolved';
  created_at: string;
}

const SEV_STYLE = {
  error: {
    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    border: 'border-rose-500/30',
    icon: AlertCircle,
  },
  warning: {
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    border: 'border-amber-500/30',
    icon: AlertTriangle,
  },
  info: {
    badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    border: 'border-sky-500/30',
    icon: Info,
  },
} as const;

export default function FindingCard({
  finding,
  onStatusUpdated,
}: {
  finding: DiscrepancyItem;
  onStatusUpdated: (updated: DiscrepancyItem) => void;
}) {
  const [ackOpen, setAckOpen] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const sev = SEV_STYLE[finding.severity] ?? SEV_STYLE.warning;
  const Icon = sev.icon;

  async function changeStatus(nextStatus: 'open' | 'acknowledged' | 'resolved') {
    setErr(null);
    if (nextStatus === 'acknowledged' && note.trim().length < 3) {
      setErr('Add a short note (at least 3 characters) to acknowledge this finding.');
      return;
    }

    setBusy(true);
    try {
      const res = await fetch(`/api/discrepancies/${encodeURIComponent(finding.id)}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: nextStatus,
          note: nextStatus === 'acknowledged' ? note.trim() : undefined,
        }),
      });
      const json = (await res.json()) as {
        discrepancy?: DiscrepancyItem;
        error?: { message?: string };
      };
      if (!res.ok || !json.discrepancy) {
        setErr(json.error?.message ?? 'Could not update status.');
        return;
      }
      setAckOpen(false);
      setNote('');
      onStatusUpdated(json.discrepancy);
    } catch {
      setErr('Network error while updating discrepancy.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <article
      className={`rounded-xl bg-surface-1 border ${
        finding.status === 'resolved' ? 'border-line opacity-75' : sev.border
      } p-4 space-y-3`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <Icon className="w-4 h-4 mt-0.5 shrink-0 text-current" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`px-2 py-0.5 rounded border text-[11px] font-mono ${sev.badge}`}>
                {finding.rule_id} &middot; {finding.severity}
              </span>
              <span className="px-2 py-0.5 rounded bg-surface-2 border border-line text-[11px] text-ink-3 capitalize">
                {finding.status}
              </span>
            </div>
            <h3 className="mt-1.5 text-sm font-semibold text-ink-1">{finding.title}</h3>
            {finding.detail && <p className="mt-0.5 text-xs text-ink-3">{finding.detail}</p>}
          </div>
        </div>
      </div>

      {(finding.value_a !== null || finding.value_b !== null) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded-lg bg-surface-2/70 border border-line p-3 space-y-1">
            <div className="flex items-center justify-between text-ink-3">
              <span className="font-mono">{finding.field_a || 'Document A'}</span>
              {finding.doc_a && (
                <Link
                  href={`/documents/${finding.doc_a}/review`}
                  className="text-emerald-400 hover:underline"
                >
                  Open doc
                </Link>
              )}
            </div>
            <div className="font-mono text-ink-1 break-words font-bengali">
              {finding.value_a ?? '—'}
            </div>
          </div>

          <div className="rounded-lg bg-surface-2/70 border border-line p-3 space-y-1">
            <div className="flex items-center justify-between text-ink-3">
              <span className="font-mono">{finding.field_b || 'Document B'}</span>
              {finding.doc_b && (
                <Link
                  href={`/documents/${finding.doc_b}/review`}
                  className="text-emerald-400 hover:underline"
                >
                  Open doc
                </Link>
              )}
            </div>
            <div className="font-mono text-ink-1 break-words font-bengali">
              {finding.value_b ?? '—'}
            </div>
          </div>
        </div>
      )}

      {err && <p className="text-xs text-rose-300">{err}</p>}

      {ackOpen && (
        <div className="rounded-lg bg-surface-2 border border-line-strong p-3 space-y-2">
          <label htmlFor={`ack-${finding.id}`} className="block text-xs text-ink-2">
            Reason for acknowledging (required)
          </label>
          <input
            id={`ack-${finding.id}`}
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Buyer approved tolerance amendment via email"
            className="w-full rounded bg-surface-1 border border-line px-2.5 py-1.5 text-xs text-ink-1"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void changeStatus('acknowledged')}
              className="rounded-md bg-amber-500 text-slate-950 font-semibold text-xs px-3 py-1"
            >
              Confirm acknowledge
            </button>
            <button
              type="button"
              onClick={() => setAckOpen(false)}
              className="text-xs text-ink-3 hover:text-ink-1 px-2 py-1"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        {finding.status === 'open' && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => setAckOpen((o) => !o)}
              className="rounded-lg border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 px-3 py-1.5 text-xs text-amber-200"
            >
              Acknowledge
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void changeStatus('resolved')}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 px-3 py-1.5 text-xs text-emerald-200"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Mark resolved</span>
            </button>
          </>
        )}

        {finding.status !== 'open' && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void changeStatus('open')}
            className="rounded-lg border border-line-strong bg-surface-2 hover:bg-white/[0.06] px-3 py-1.5 text-xs text-ink-2"
          >
            Re-open
          </button>
        )}
      </div>
    </article>
  );
}
