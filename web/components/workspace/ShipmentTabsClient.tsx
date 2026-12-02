'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckSquare, Square } from 'lucide-react';
import { DocStatusChip, ShipmentStatusChip } from '@/components/domain/StatusChip';
import ShipmentDocumentsPanel, {
  type ShipmentDocumentItem,
} from '@/components/workspace/ShipmentDocumentsPanel';
import ShipmentDiscrepanciesPanel from '@/components/workspace/ShipmentDiscrepanciesPanel';
import type { DiscrepancyItem } from '@/components/domain/FindingCard';
import { daysUntilDhaka, formatDhakaDate, formatMoney } from '@/lib/format';
import type { ShipmentStatus } from '@/lib/documents/constants';

export interface RequiredDocChecklistRow {
  label: string;
  extractableType: 'invoice' | 'packing_list' | null;
}

export interface TimelineEntry {
  id: number | string;
  action: string;
  entity: string;
  created_at: string;
}

export default function ShipmentTabsClient({
  companyId,
  shipment,
  openLcs,
  documents,
  discrepancies,
  timeline,
  requiredChecklist,
  autoFocusUpload = false,
}: {
  companyId: string;
  shipment: {
    id: string;
    reference: string;
    buyer_name: string | null;
    po_numbers: string[];
    lc_id: string | null;
    lc_number: string | null;
    lc_remaining: number | null;
    lc_currency: string | null;
    status: ShipmentStatus;
    port_of_loading: string | null;
    port_of_discharge: string | null;
    planned_ship_date: string | null;
    notes: string | null;
    manual_checklist: Record<string, boolean>;
  };
  openLcs: { id: string; lc_number: string }[];
  documents: ShipmentDocumentItem[];
  discrepancies: DiscrepancyItem[];
  timeline: TimelineEntry[];
  requiredChecklist: RequiredDocChecklistRow[];
  autoFocusUpload?: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<'overview' | 'documents' | 'discrepancies' | 'timeline'>(
    autoFocusUpload ? 'documents' : 'overview'
  );
  const [checklist, setChecklist] = useState<Record<string, boolean>>(
    shipment.manual_checklist ?? {}
  );
  const [busyAction, setBusyAction] = useState(false);

  const openErrors = discrepancies.filter(
    (d) => d.status === 'open' && d.severity === 'error'
  ).length;
  const openWarnings = discrepancies.filter(
    (d) => d.status === 'open' && d.severity === 'warning'
  ).length;
  const daysLeft = daysUntilDhaka(shipment.planned_ship_date);

  async function patchShipment(payload: Record<string, unknown>) {
    setBusyAction(true);
    try {
      const res = await fetch(`/api/shipments/${encodeURIComponent(shipment.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) router.refresh();
    } finally {
      setBusyAction(false);
    }
  }

  async function toggleManualItem(label: string) {
    const next = { ...checklist, [label]: !checklist[label] };
    setChecklist(next);
    await patchShipment({ manual_checklist: next });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold font-mono text-ink-1">{shipment.reference}</h1>
            <ShipmentStatusChip status={shipment.status} />
            {openErrors > 0 && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-500/15 text-rose-300 border border-rose-500/30">
                {openErrors} error{openErrors > 1 ? 's' : ''}
              </span>
            )}
            {openWarnings > 0 && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30">
                {openWarnings} warning{openWarnings > 1 ? 's' : ''}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-ink-3 font-bengali">
            {shipment.buyer_name || 'Buyer not set'}
            {shipment.lc_number ? ` · LC ${shipment.lc_number}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {shipment.status !== 'shipped' && shipment.status !== 'closed' && (
            <button
              type="button"
              disabled={busyAction}
              onClick={() => void patchShipment({ status: 'shipped' })}
              className="rounded-lg border border-sky-500/30 bg-sky-500/10 hover:bg-sky-500/20 px-3 py-1.5 text-xs font-medium text-sky-200"
            >
              Mark shipped
            </button>
          )}
          {shipment.status !== 'closed' && (
            <button
              type="button"
              disabled={busyAction}
              onClick={() => void patchShipment({ status: 'closed' })}
              className="rounded-lg border border-line-strong bg-surface-2 hover:bg-white/[0.06] px-3 py-1.5 text-xs text-ink-2"
            >
              Close shipment
            </button>
          )}
        </div>
      </div>

      {/* Tab navigation */}
      <div className="flex items-center gap-1 border-b border-line overflow-x-auto">
        {(
          [
            { id: 'overview', label: 'Overview' },
            { id: 'documents', label: `Documents (${documents.length})` },
            {
              id: 'discrepancies',
              label: `Discrepancies (${discrepancies.filter((d) => d.status === 'open').length})`,
            },
            { id: 'timeline', label: 'Timeline' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
              tab === t.id
                ? 'border-emerald-400 text-emerald-300'
                : 'border-transparent text-ink-3 hover:text-ink-1'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl bg-surface-1 border border-line p-4 space-y-1">
              <div className="text-xs text-ink-3">Linked LC</div>
              {shipment.lc_id && shipment.lc_number ? (
                <>
                  <Link
                    href={`/bonds/lc/${shipment.lc_id}`}
                    className="block font-mono text-sm font-semibold text-emerald-400 hover:underline"
                  >
                    {shipment.lc_number}
                  </Link>
                  <div className="text-xs text-ink-3">
                    Remaining: {formatMoney(shipment.lc_remaining, shipment.lc_currency)}
                  </div>
                </>
              ) : (
                <select
                  aria-label="Link LC"
                  value=""
                  disabled={busyAction}
                  onChange={(e) => {
                    if (e.target.value) void patchShipment({ lc_id: e.target.value });
                  }}
                  className="mt-1 w-full rounded bg-surface-2 border border-line-strong px-2.5 py-1.5 text-xs text-ink-1"
                >
                  <option value="">Link an open LC...</option>
                  {openLcs.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.lc_number}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="rounded-xl bg-surface-1 border border-line p-4 space-y-1">
              <div className="text-xs text-ink-3">Planned ship date</div>
              <div className="text-sm font-medium text-ink-1">
                {formatDhakaDate(shipment.planned_ship_date)}
              </div>
              <div className="text-xs text-ink-3">
                {daysLeft === null
                  ? 'No ship date set'
                  : daysLeft < 0
                    ? `${Math.abs(daysLeft)} day(s) past`
                    : `${daysLeft} day(s) left`}
              </div>
            </div>

            <div className="rounded-xl bg-surface-1 border border-line p-4 space-y-1">
              <div className="text-xs text-ink-3">Route &amp; POs</div>
              <div className="text-sm text-ink-1">
                {shipment.port_of_loading || '—'} → {shipment.port_of_discharge || '—'}
              </div>
              <div className="text-xs font-mono text-ink-3 truncate">
                PO: {shipment.po_numbers.length > 0 ? shipment.po_numbers.join(', ') : '—'}
              </div>
            </div>
          </div>

          <section className="rounded-2xl bg-surface-1 border border-line overflow-hidden">
            <div className="px-5 py-3.5 border-b border-line flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink-1">Required Documents Checklist</h2>
              <button
                type="button"
                onClick={() => setTab('documents')}
                className="text-xs text-emerald-400 hover:underline"
              >
                Upload documents
              </button>
            </div>
            <div className="divide-y divide-line">
              {requiredChecklist.map((item) => {
                const matchedDoc = item.extractableType
                  ? documents.find((d) => d.doc_type === item.extractableType)
                  : null;
                const manualChecked = Boolean(checklist[item.label]);

                return (
                  <div
                    key={item.label}
                    className="px-5 py-3 flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="flex items-center gap-3">
                      {item.extractableType ? (
                        <span className="text-ink-1 font-medium">{item.label}</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void toggleManualItem(item.label)}
                          className="inline-flex items-center gap-2 text-ink-1 hover:text-emerald-300"
                        >
                          {manualChecked ? (
                            <CheckSquare className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <Square className="w-4 h-4 text-ink-3" />
                          )}
                          <span>{item.label}</span>
                        </button>
                      )}
                    </div>

                    <div>
                      {item.extractableType ? (
                        matchedDoc ? (
                          <div className="flex items-center gap-2">
                            <DocStatusChip status={matchedDoc.status} />
                            <Link
                              href={`/documents/${matchedDoc.id}/review`}
                              className="text-xs text-emerald-400 hover:underline"
                            >
                              Open
                            </Link>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setTab('documents')}
                            className="text-xs px-2.5 py-1 rounded-md border border-amber-500/30 bg-amber-500/10 text-amber-200"
                          >
                            Missing — Upload
                          </button>
                        )
                      ) : (
                        <span className="text-xs text-ink-3">
                          {manualChecked ? 'Ready (manual)' : 'Manual check'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {shipment.notes && (
            <section className="rounded-xl bg-surface-1 border border-line p-4">
              <div className="text-xs font-semibold uppercase text-ink-3 mb-1">Notes</div>
              <p className="text-sm text-ink-2 whitespace-pre-wrap">{shipment.notes}</p>
            </section>
          )}
        </div>
      )}

      {tab === 'documents' && (
        <ShipmentDocumentsPanel
          companyId={companyId}
          shipmentId={shipment.id}
          initialDocuments={documents}
          autoFocusUpload={autoFocusUpload}
        />
      )}

      {tab === 'discrepancies' && (
        <ShipmentDiscrepanciesPanel shipmentId={shipment.id} initialFindings={discrepancies} />
      )}

      {tab === 'timeline' && (
        <section className="rounded-2xl bg-surface-1 border border-line overflow-hidden">
          <div className="px-5 py-3.5 border-b border-line">
            <h2 className="text-sm font-semibold text-ink-1">Activity Timeline</h2>
          </div>
          {timeline.length === 0 ? (
            <div className="p-6 text-xs text-ink-3">No activity recorded for this shipment yet.</div>
          ) : (
            <div className="divide-y divide-line">
              {timeline.map((ev) => (
                <div key={ev.id} className="px-5 py-3 flex items-center justify-between text-xs">
                  <span className="font-mono text-ink-1">{ev.action}</span>
                  <span className="text-ink-3">{formatDhakaDate(ev.created_at)}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
