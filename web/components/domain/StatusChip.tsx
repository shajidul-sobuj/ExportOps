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
import { Badge, type Tone } from '@/components/ui/badge';
import type { DocStatus, ShipmentStatus } from '@/lib/documents/constants';

/**
 * Status chips (IMPLEMENTATION.md §12.1). Every chip pairs colour with an icon and a text label,
 * so colour is never the only signal.
 */
interface ChipCfg {
  label: string;
  tone: Tone;
  icon: LucideIcon;
  spin?: boolean;
}

const DOC_STATUS: Record<DocStatus, ChipCfg> = {
  uploaded: { label: 'Uploaded', tone: 'neutral', icon: FileUp },
  queued: { label: 'Queued', tone: 'neutral', icon: Clock },
  processing: { label: 'Processing', tone: 'info', icon: Loader2, spin: true },
  needs_review: { label: 'Needs review', tone: 'warn', icon: ScanSearch },
  confirmed: { label: 'Confirmed', tone: 'ok', icon: CheckCircle2 },
  failed: { label: 'Failed', tone: 'err', icon: XCircle },
};

const SHIPMENT_STATUS: Record<ShipmentStatus, ChipCfg> = {
  draft: { label: 'Draft', tone: 'neutral', icon: FileEdit },
  in_progress: { label: 'In progress', tone: 'info', icon: Clock },
  ready_to_ship: { label: 'Ready to ship', tone: 'ok', icon: PackageCheck },
  shipped: { label: 'Shipped', tone: 'brand', icon: Ship },
  closed: { label: 'Closed', tone: 'neutral', icon: Archive },
};

const INSTRUMENT_STATUS: Record<string, ChipCfg> = {
  open: { label: 'Open', tone: 'ok', icon: CircleDot },
  expired: { label: 'Expired', tone: 'err', icon: AlertOctagon },
  closed: { label: 'Closed', tone: 'neutral', icon: Lock },
};

const SEVERITY: Record<'error' | 'warning' | 'info', ChipCfg> = {
  error: { label: 'Error', tone: 'err', icon: AlertOctagon },
  warning: { label: 'Warning', tone: 'warn', icon: AlertTriangle },
  info: { label: 'Info', tone: 'info', icon: Info },
};

export function shipmentStatusLabel(status: ShipmentStatus): string {
  return (SHIPMENT_STATUS[status] ?? SHIPMENT_STATUS.draft).label;
}

export function DocStatusChip({ status }: { status: DocStatus }) {
  const cfg = DOC_STATUS[status] ?? DOC_STATUS.uploaded;
  return (
    <Badge tone={cfg.tone} icon={cfg.icon} spin={cfg.spin}>
      {cfg.label}
    </Badge>
  );
}

export function ShipmentStatusChip({ status }: { status: ShipmentStatus }) {
  const cfg = SHIPMENT_STATUS[status] ?? SHIPMENT_STATUS.draft;
  return (
    <Badge tone={cfg.tone} icon={cfg.icon}>
      {cfg.label}
    </Badge>
  );
}

export function LcBondStatusChip({ status }: { status: string }) {
  const cfg = INSTRUMENT_STATUS[status.toLowerCase()] ?? { label: status, tone: 'neutral' as Tone, icon: CircleDot };
  return (
    <Badge tone={cfg.tone} icon={cfg.icon} className="capitalize">
      {cfg.label}
    </Badge>
  );
}

export function SeverityChip({ severity, prefix }: { severity: 'error' | 'warning' | 'info'; prefix?: string }) {
  const cfg = SEVERITY[severity] ?? SEVERITY.warning;
  return (
    <Badge tone={cfg.tone} icon={cfg.icon} size="sm">
      {prefix ? (
        <>
          <span className="font-mono">{prefix}</span>
          <span aria-hidden="true">·</span>
          <span>{cfg.label}</span>
        </>
      ) : (
        cfg.label
      )}
    </Badge>
  );
}
