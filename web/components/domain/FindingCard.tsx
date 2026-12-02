'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  ExternalLink,
  FileText,
  Info,
  MessageSquare,
  MessageSquarePlus,
  RotateCcw,
  X,
} from 'lucide-react';
import { SeverityChip } from '@/components/domain/StatusChip';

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
    border: 'border-rose-500/30',
    accentBar: 'bg-rose-500',
    iconBg: 'bg-rose-500/15 border-rose-500/30 text-rose-400',
    icon: AlertOctagon,
  },
  warning: {
    border: 'border-amber-500/30',
    accentBar: 'bg-amber-400',
    iconBg: 'bg-amber-500/15 border-amber-500/30 text-amber-400',
    icon: AlertTriangle,
  },
  info: {
    border: 'border-sky-500/30',
    accentBar: 'bg-sky-400',
    iconBg: 'bg-sky-500/15 border-sky-500/30 text-sky-400',
    icon: Info,
  },
} as const;

const STATUS_BADGE = {
  open: {
    label: 'Open',
    className: 'bg-surface-2 border-line-strong text-ink-2',
    icon: AlertOctagon,
  },
  acknowledged: {
    label: 'Acknowledged',
    className: 'bg-amber-500/10 border-amber-500/30 text-amber-200',
    icon: MessageSquare,
  },
  resolved: {
    label: 'Resolved',
    className: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300',
    icon: CheckCircle2,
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
  const SevIcon = sev.icon;
  const st = STATUS_BADGE[finding.status] ?? STATUS_BADGE.open;
  const StIcon = st.icon;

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
      className={`relative overflow-hidden rounded-2xl bg-surface-1 border transition-colors ${
        finding.status === 'resolved' ? 'border-line opacity-75' : sev.border
      }`}
    >
      {/* Left accent rail */}
      <span
        aria-hidden="true"
        className={`absolute left-0 top-0 bottom-0 w-1 ${
          finding.status === 'resolved' ? 'bg-emerald-500/60' : sev.accentBar
        }`}
      />

      <div className="p-4 sm:p-5 pl-5 sm:pl-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${
                finding.status === 'resolved'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                  : sev.iconBg
              }`}
            >
              {finding.status === 'resolved' ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <SevIcon className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <SeverityChip severity={finding.severity} prefix={finding.rule_id} />
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-medium ${st.className}`}
                >
                  <StIcon className="w-3 h-3" aria-hidden="true" />
                  <span>{st.label}</span>
                </span>
              </div>
              <h3 className="mt-2 text-sm sm:text-base font-semibold text-ink-1">
                {finding.title}
              </h3>
              {finding.detail && (
                <p className="mt-1 text-xs sm:text-sm text-ink-3 leading-relaxed">
                  {finding.detail}
                </p>
              )}
            </div>
          </div>
        </div>

        {(finding.value_a !== null || finding.value_b !== null) && (
          <div className="relative grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-surface-2/80 border border-line p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-ink-3">
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] truncate">
                  <FileText className="w-3.5 h-3.5 text-ink-3 shrink-0" />
                  <span className="truncate">{finding.field_a || 'Document A'}</span>
                </span>
                {finding.doc_a && (
                  <Link
                    href={`/documents/${finding.doc_a}/review`}
                    className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300 font-medium shrink-0"
                  >
                    <span>Open doc</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                )}
              </div>
              <div className="font-mono text-sm text-ink-1 break-words font-bengali bg-surface-1/80 rounded-lg px-2.5 py-2 border border-line">
                {finding.value_a ?? '—'}
              </div>
            </div>

            {/* Center comparison indicator on desktop */}
            <div
              aria-hidden="true"
              className="hidden sm:flex items-center justify-center w-6 h-6 rounded-full bg-surface-1 border border-line-strong text-ink-3 absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 shadow"
            >
              <ArrowLeftRight className="w-3 h-3" />
            </div>

            <div className="rounded-xl bg-surface-2/80 border border-line p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-ink-3">
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] truncate">
                  <FileText className="w-3.5 h-3.5 text-ink-3 shrink-0" />
                  <span className="truncate">{finding.field_b || 'Document B'}</span>
                </span>
                {finding.doc_b && (
                  <Link
                    href={`/documents/${finding.doc_b}/review`}
                    className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300 font-medium shrink-0"
                  >
                    <span>Open doc</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                )}
              </div>
              <div className="font-mono text-sm text-ink-1 break-words font-bengali bg-surface-1/80 rounded-lg px-2.5 py-2 border border-line">
                {finding.value_b ?? '—'}
              </div>
            </div>
          </div>
        )}

        {err && (
          <div
            role="alert"
            className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200 flex items-center gap-2"
          >
            <AlertOctagon className="w-3.5 h-3.5 shrink-0" />
            <span>{err}</span>
          </div>
        )}

        {ackOpen && (
          <div className="rounded-xl bg-surface-2 border border-amber-500/30 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor={`ack-${finding.id}`}
                className="text-xs font-medium text-ink-2 flex items-center gap-1.5"
              >
                <MessageSquarePlus className="w-3.5 h-3.5 text-amber-400" />
                <span>Reason for acknowledging (required)</span>
              </label>
              <button
                type="button"
                onClick={() => setAckOpen(false)}
                aria-label="Close acknowledge note"
                className="text-ink-3 hover:text-ink-1 p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <input
              id={`ack-${finding.id}`}
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Buyer approved tolerance amendment via email"
              className="w-full rounded-lg bg-surface-1 border border-line-strong px-3 py-2 text-xs text-ink-1 placeholder:text-ink-3/60 focus:outline-none focus:ring-2 focus:ring-amber-400/50"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void changeStatus('acknowledged')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-semibold text-xs px-3 py-1.5 transition-colors"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Confirm acknowledge</span>
              </button>
              <button
                type="button"
                onClick={() => setAckOpen(false)}
                className="text-xs text-ink-3 hover:text-ink-1 px-2.5 py-1.5"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-line/70">
          {finding.status === 'open' && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => setAckOpen((o) => !o)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 px-3 py-1.5 text-xs font-medium text-amber-200 transition-colors"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                <span>Acknowledge</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void changeStatus('resolved')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 px-3 py-1.5 text-xs font-medium text-emerald-200 transition-colors"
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface-2 hover:bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-ink-2 hover:text-ink-1 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Re-open</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
