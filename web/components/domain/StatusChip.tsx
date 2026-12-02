'use client';

import React from 'react';
import { Loader2 } from 'lucide-react';
import type { DocStatus, ShipmentStatus } from '@/lib/documents/constants';

const DOC_STATUS_STYLE: Record<DocStatus, { label: string; className: string; spin?: boolean }> = {
  uploaded: {
    label: 'Uploaded',
    className: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  },
  queued: {
    label: 'Queued',
    className: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  },
  processing: {
    label: 'Processing',
    className: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    spin: true,
  },
  needs_review: {
    label: 'Needs review',
    className: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  confirmed: {
    label: 'Confirmed',
    className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  failed: {
    label: 'Failed',
    className: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
};

const SHIPMENT_STATUS_STYLE: Record<ShipmentStatus, { label: string; className: string }> = {
  draft: {
    label: 'Draft',
    className: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  },
  in_progress: {
    label: 'In progress',
    className: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  ready_to_ship: {
    label: 'Ready to ship',
    className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  shipped: {
    label: 'Shipped',
    className: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
  closed: {
    label: 'Closed',
    className: 'bg-slate-600/20 text-slate-400 border-slate-600/30',
  },
};

export function DocStatusChip({ status }: { status: DocStatus }) {
  const cfg = DOC_STATUS_STYLE[status] ?? DOC_STATUS_STYLE.uploaded;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-medium ${cfg.className}`}
    >
      {cfg.spin && <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />}
      <span>{cfg.label}</span>
    </span>
  );
}

export function ShipmentStatusChip({ status }: { status: ShipmentStatus }) {
  const cfg = SHIPMENT_STATUS_STYLE[status] ?? SHIPMENT_STATUS_STYLE.draft;
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-xs font-medium ${cfg.className}`}
    >
      {cfg.label}
    </span>
  );
}
