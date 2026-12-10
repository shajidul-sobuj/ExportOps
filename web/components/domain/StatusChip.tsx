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

const TONE_NEUTRAL =
  'bg-surface-2 text-ink-2 border-line-strong';
const TONE_INFO =
  'bg-sky-600/10 text-sky-800 border-sky-600/25 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30';
const TONE_WARN =
  'bg-[#EFC352]/20 text-amber-900 border-[#EFC352]/45 dark:bg-[#EFC352]/15 dark:text-[#EFC352] dark:border-[#EFC352]/30';
const TONE_OK =
  'bg-[#D2E3AA]/45 text-[#165144] border-[#165144]/25 dark:bg-[#41B784]/15 dark:text-[#41B784] dark:border-[#41B784]/30';
const TONE_ERR =
  'bg-[#DD5555]/12 text-[#b83232] border-[#DD5555]/30 dark:bg-[#DD5555]/15 dark:text-[#FCA5A5] dark:border-[#DD5555]/35';

const DOC_STATUS_STYLE: Record<
  DocStatus,
  { label: string; className: string; icon: LucideIcon; spin?: boolean }
> = {
  uploaded: {
    label: 'Uploaded',
    className: TONE_NEUTRAL,
    icon: FileUp,
  },
  queued: {
    label: 'Queued',
    className: TONE_NEUTRAL,
    icon: Clock,
  },
  processing: {
    label: 'Processing',
    className: TONE_INFO,
    icon: Loader2,
    spin: true,
  },
  needs_review: {
    label: 'Needs review',
    className: TONE_WARN,
    icon: ScanSearch,
  },
  confirmed: {
    label: 'Confirmed',
    className: TONE_OK,
    icon: CheckCircle2,
  },
  failed: {
    label: 'Failed',
    className: TONE_ERR,
    icon: XCircle,
  },
};

const SHIPMENT_STATUS_STYLE: Record<
  ShipmentStatus,
  { label: string; className: string; icon: LucideIcon }
> = {
  draft: {
    label: 'Draft',
    className: TONE_NEUTRAL,
    icon: FileEdit,
  },
  in_progress: {
    label: 'In progress',
    className: TONE_WARN,
    icon: Clock,
  },
  ready_to_ship: {
    label: 'Ready to ship',
    className: TONE_OK,
    icon: PackageCheck,
  },
  shipped: {
    label: 'Shipped',
    className: TONE_INFO,
    icon: Ship,
  },
  closed: {
    label: 'Closed',
    className: TONE_NEUTRAL,
    icon: Archive,
  },
};

const INSTRUMENT_STATUS_STYLE: Record<
  string,
  { label: string; className: string; icon: LucideIcon }
> = {
  open: {
    label: 'Open',
    className: TONE_OK,
    icon: CircleDot,
  },
  expired: {
    label: 'Expired',
    className: TONE_ERR,
    icon: AlertOctagon,
  },
  closed: {
    label: 'Closed',
    className: TONE_NEUTRAL,
    icon: Lock,
  },
};

const SEVERITY_STYLE = {
  error: {
    label: 'Error',
    className: TONE_ERR,
    icon: AlertOctagon,
  },
  warning: {
    label: 'Warning',
    className: TONE_WARN,
    icon: AlertTriangle,
  },
  info: {
    label: 'Info',
    className: TONE_INFO,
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
    className: TONE_NEUTRAL,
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
