'use client';

import React from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Archive,
  CheckCircle2,
  CircleDot,
  Clock,
  FileEdit,
  FileUp,
  Info,
  Loader2,
  Lock,
  PackageCheck,
  ScanSearch,
  Ship,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import type { DocStatus, ShipmentStatus } from '@/lib/documents/constants';

const DOC_STATUS_STYLE: Record<
  DocStatus,
  { label: string; className: string; icon: LucideIcon; spin?: boolean }
> = {
  uploaded: {
    label: 'Uploaded',
    className: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
    icon: FileUp,
  },
  queued: {
    label: 'Queued',
    className: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
    icon: Clock,
  },
  processing: {
    label: 'Processing',
    className: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    icon: Loader2,
    spin: true,
  },
  needs_review: {
    label: 'Needs review',
    className: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    icon: ScanSearch,
  },
  confirmed: {
    label: 'Confirmed',
    className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    icon: CheckCircle2,
  },
  failed: {
    label: 'Failed',
    className: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    icon: XCircle,
  },
};

const SHIPMENT_STATUS_STYLE: Record<
  ShipmentStatus,
  { label: string; className: string; icon: LucideIcon }
> = {
  draft: {
    label: 'Draft',
    className: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
    icon: FileEdit,
  },
  in_progress: {
    label: 'In progress',
    className: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    icon: Clock,
  },
  ready_to_ship: {
    label: 'Ready to ship',
    className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    icon: PackageCheck,
  },
  shipped: {
    label: 'Shipped',
    className: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    icon: Ship,
  },
  closed: {
    label: 'Closed',
    className: 'bg-slate-600/20 text-slate-400 border-slate-600/30',
    icon: Archive,
  },
};

const INSTRUMENT_STATUS_STYLE: Record<
  string,
  { label: string; className: string; icon: LucideIcon }
> = {
  open: {
    label: 'Open',
    className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    icon: CircleDot,
  },
  expired: {
    label: 'Expired',
    className: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    icon: AlertOctagon,
  },
  closed: {
    label: 'Closed',
    className: 'bg-slate-600/20 text-slate-400 border-slate-600/30',
    icon: Lock,
  },
};

const SEVERITY_STYLE = {
  error: {
    label: 'Error',
    className: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    icon: AlertOctagon,
  },
  warning: {
    label: 'Warning',
    className: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    icon: AlertTriangle,
  },
  info: {
    label: 'Info',
    className: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    icon: Info,
  },
} as const;

export function DocStatusChip({ status }: { status: DocStatus }) {
  const cfg = DOC_STATUS_STYLE[status] ?? DOC_STATUS_STYLE.uploaded;
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-medium whitespace-nowrap ${cfg.className}`}
    >
      <Icon
        className={`w-3 h-3 shrink-0 ${cfg.spin ? 'animate-spin' : ''}`}
        aria-hidden="true"
      />
      <span>{cfg.label}</span>
    </span>
  );
}

export function ShipmentStatusChip({ status }: { status: ShipmentStatus }) {
  const cfg = SHIPMENT_STATUS_STYLE[status] ?? SHIPMENT_STATUS_STYLE.draft;
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-medium whitespace-nowrap ${cfg.className}`}
    >
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

export function LcBondStatusChip({ status }: { status: string }) {
  const key = status.toLowerCase();
  const cfg = INSTRUMENT_STATUS_STYLE[key] ?? {
    label: status,
    className: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
    icon: CircleDot,
  };
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-medium capitalize whitespace-nowrap ${cfg.className}`}
    >
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

export function SeverityChip({
  severity,
  prefix,
}: {
  severity: 'error' | 'warning' | 'info';
  prefix?: string;
}) {
  const cfg = SEVERITY_STYLE[severity] ?? SEVERITY_STYLE.warning;
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-mono font-medium whitespace-nowrap ${cfg.className}`}
    >
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{prefix ? `${prefix} · ${cfg.label.toLowerCase()}` : cfg.label}</span>
    </span>
  );
}
