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
import { Badge, type Tone } from '@/components/ui/badge';
import type { DocStatus, ShipmentStatus } from '@/lib/documents/constants';
import { useLanguage } from '@/components/domain/LanguageContext';
import type { MessageKey } from '@/lib/i18n/translations';

/**
 * Status chips (IMPLEMENTATION.md §12.1). Every chip pairs colour with an icon and a text label,
 * so colour is never the only signal.
 */
interface ChipCfg {
  label: MessageKey;
  tone: Tone;
  icon: LucideIcon;
  spin?: boolean;
}

const DOC_STATUS: Record<DocStatus, ChipCfg> = {
  uploaded: { label: 'status.doc.uploaded', tone: 'neutral', icon: FileUp },
  queued: { label: 'status.doc.queued', tone: 'neutral', icon: Clock },
  processing: { label: 'status.doc.processing', tone: 'info', icon: Loader2, spin: true },
  needs_review: { label: 'status.doc.needs_review', tone: 'warn', icon: ScanSearch },
  confirmed: { label: 'status.doc.confirmed', tone: 'ok', icon: CheckCircle2 },
  failed: { label: 'status.doc.failed', tone: 'err', icon: XCircle },
};

const SHIPMENT_STATUS: Record<ShipmentStatus, ChipCfg> = {
  draft: { label: 'status.shipment.draft', tone: 'neutral', icon: FileEdit },
  in_progress: { label: 'status.shipment.in_progress', tone: 'info', icon: Clock },
  ready_to_ship: { label: 'status.shipment.ready_to_ship', tone: 'ok', icon: PackageCheck },
  shipped: { label: 'status.shipment.shipped', tone: 'brand', icon: Ship },
  closed: { label: 'status.shipment.closed', tone: 'neutral', icon: Archive },
};

const INSTRUMENT_STATUS: Record<string, ChipCfg | undefined> = {
  open: { label: 'status.instrument.open', tone: 'ok', icon: CircleDot },
  expired: { label: 'status.instrument.expired', tone: 'err', icon: AlertOctagon },
  closed: { label: 'status.instrument.closed', tone: 'neutral', icon: Lock },
};

const SEVERITY: Record<'error' | 'warning' | 'info', ChipCfg> = {
  error: { label: 'severity.error', tone: 'err', icon: AlertOctagon },
  warning: { label: 'severity.warning', tone: 'warn', icon: AlertTriangle },
  info: { label: 'severity.info', tone: 'info', icon: Info },
};

export function DocStatusChip({ status }: { status: DocStatus }) {
  const { t } = useLanguage();
  const cfg = DOC_STATUS[status] ?? DOC_STATUS.uploaded;
  return (
    <Badge tone={cfg.tone} icon={cfg.icon} spin={cfg.spin}>
      {t(cfg.label)}
    </Badge>
  );
}

export function ShipmentStatusChip({ status }: { status: ShipmentStatus }) {
  const { t } = useLanguage();
  const cfg = SHIPMENT_STATUS[status] ?? SHIPMENT_STATUS.draft;
  return (
    <Badge tone={cfg.tone} icon={cfg.icon}>
      {t(cfg.label)}
    </Badge>
  );
}

export function LcBondStatusChip({ status }: { status: string }) {
  const { t } = useLanguage();
  const cfg = INSTRUMENT_STATUS[status.toLowerCase()];
  return (
    <Badge tone={cfg?.tone ?? 'neutral'} icon={cfg?.icon ?? CircleDot} className="capitalize">
      {cfg ? t(cfg.label) : status}
    </Badge>
  );
}

export function SeverityChip({ severity, prefix }: { severity: 'error' | 'warning' | 'info'; prefix?: string }) {
  const { t } = useLanguage();
  const cfg = SEVERITY[severity] ?? SEVERITY.warning;
  return (
    <Badge tone={cfg.tone} icon={cfg.icon} size="sm">
      {prefix ? (
        <>
          <span className="font-mono">{prefix}</span>
          <span aria-hidden="true">·</span>
          <span>{t(cfg.label)}</span>
        </>
      ) : (
        t(cfg.label)
      )}
    </Badge>
  );
}
