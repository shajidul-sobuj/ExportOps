import React from 'react';
import {
  AlertOctagon,
  Check,
  FileEdit,
  PackageCheck,
  ScanSearch,
  ShieldCheck,
  Ship,
  UploadCloud,
  type LucideIcon,
} from 'lucide-react';
import {
  computeShipmentMilestones,
  type MilestoneKey,
} from '@/lib/shipments/milestones';
import type { DocStatus, DocType, ShipmentStatus } from '@/lib/documents/constants';

const STEP_ICONS: Record<MilestoneKey, LucideIcon> = {
  draft: FileEdit,
  docs_uploaded: UploadCloud,
  reviewed: ScanSearch,
  checks_clear: ShieldCheck,
  ready_to_ship: PackageCheck,
  shipped: Ship,
};

export default function ShipmentMilestoneStepper({
  shipmentStatus,
  documents,
  openErrorCount,
}: {
  shipmentStatus: ShipmentStatus;
  documents: { doc_type: DocType; status: DocStatus }[];
  openErrorCount: number;
}) {
  const { steps, completedCount, blockerLabel } = computeShipmentMilestones({
    shipmentStatus,
    documents,
    openErrorCount,
  });

  const pct = Math.round((completedCount / steps.length) * 100);

  return (
    <section
      aria-label="Shipment milestone progress"
      className="rounded-2xl bg-surface-1 border border-line p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-ink-1">Shipment Readiness Progress</span>
        <div className="flex items-center gap-2">
          {blockerLabel && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-200 text-[11px]">
              <AlertOctagon className="w-3 h-3 text-amber-400 shrink-0" />
              <span>{blockerLabel}</span>
            </span>
          )}
          <span className="font-mono text-ink-3">
            {completedCount}/{steps.length} stages ({pct}%)
          </span>
        </div>
      </div>

      {/* Horizontal stepper on sm+ */}
      <ol className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
        {steps.map((step) => {
          const Icon =
            step.state === 'done'
              ? Check
              : step.state === 'blocked'
                ? AlertOctagon
                : STEP_ICONS[step.key];

          const boxTone =
            step.state === 'done'
              ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-300'
              : step.state === 'blocked'
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                : step.state === 'current'
                  ? 'bg-amber-500/12 border-amber-500/35 text-amber-200'
                  : 'bg-surface-2/50 border-line text-ink-3';

          const badgeTone =
            step.state === 'done'
              ? 'bg-emerald-500 text-slate-950'
              : step.state === 'blocked'
                ? 'bg-rose-500 text-white'
                : step.state === 'current'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-surface-1 border border-line text-ink-3';

          return (
            <li
              key={step.key}
              className={`rounded-xl border px-3 py-2.5 flex items-center gap-2.5 text-xs ${boxTone}`}
            >
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${badgeTone}`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              <span className="font-medium leading-tight truncate">{step.label}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
