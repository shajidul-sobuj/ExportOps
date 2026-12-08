'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  Archive,
  ArrowRight,
  CalendarClock,
  CheckSquare,
  ClipboardCheck,
  ExternalLink,
  Files,
  History,
  Landmark,
  LayoutGrid,
  Navigation,
  Pencil,
  Printer,
  Save,
  ShieldAlert,
  Ship,
  Square,
  StickyNote,
  UploadCloud,
  X,
} from 'lucide-react';
import { DocStatusChip, ShipmentStatusChip } from '@/components/domain/StatusChip';
import ShipmentMilestoneStepper from '@/components/domain/ShipmentMilestoneStepper';
import ShipmentDocumentsPanel, {
  type ShipmentDocumentItem,
} from '@/components/workspace/ShipmentDocumentsPanel';
import ShipmentDiscrepanciesPanel from '@/components/workspace/ShipmentDiscrepanciesPanel';
import type { DiscrepancyItem } from '@/components/domain/FindingCard';
import { daysUntilDhaka, formatDhakaDate, formatMoney } from '@/lib/format';
import type { ShipmentStatus } from '@/lib/documents/constants';

export interface RequiredDocChecklistRow {
  label: string;
  extractableType: 'invoice' | 'packing_list' | 'bill_of_lading' | 'utilization_declaration' | null;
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
  canDeleteDocs = false,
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
  canDeleteDocs?: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<'overview' | 'documents' | 'discrepancies' | 'timeline'>(
    autoFocusUpload ? 'documents' : 'overview'
  );
  const [checklist, setChecklist] = useState<Record<string, boolean>>(
    shipment.manual_checklist ?? {}
  );
  const [busyAction, setBusyAction] = useState(false);

  // Inline Edit Shipment modal state
  const [editOpen, setEditOpen] = useState(false);
  const [editBuyer, setEditBuyer] = useState(shipment.buyer_name ?? '');
  const [editLcId, setEditLcId] = useState(shipment.lc_id ?? '');
  const [editShipDate, setEditShipDate] = useState(shipment.planned_ship_date ?? '');
  const [editPol, setEditPol] = useState(shipment.port_of_loading ?? '');
  const [editPod, setEditPod] = useState(shipment.port_of_discharge ?? '');
  const [editPos, setEditPos] = useState(shipment.po_numbers.join(', '));
  const [editNotes, setEditNotes] = useState(shipment.notes ?? '');

  async function handleSaveEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const pos = editPos
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    await patchShipment({
      buyer_name: editBuyer.trim() || null,
      lc_id: editLcId || null,
      planned_ship_date: editShipDate || null,
      port_of_loading: editPol.trim() || null,
      port_of_discharge: editPod.trim() || null,
      po_numbers: pos,
      notes: editNotes.trim() || null,
    });
    setEditOpen(false);
  }

  const openErrors = discrepancies.filter(
    (d) => d.status === 'open' && d.severity === 'error'
  ).length;
  const openWarnings = discrepancies.filter(
    (d) => d.status === 'open' && d.severity === 'warning'
  ).length;
  const openDiscrepancyTotal = discrepancies.filter((d) => d.status === 'open').length;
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

  const tabs = [
    { id: 'overview' as const, label: 'Overview', icon: LayoutGrid, count: null },
    { id: 'documents' as const, label: 'Documents', icon: Files, count: documents.length },
    {
      id: 'discrepancies' as const,
      label: 'Discrepancies',
      icon: ShieldAlert,
      count: openDiscrepancyTotal,
      alertTone: openErrors > 0 ? 'error' : openWarnings > 0 ? 'warning' : 'neutral',
    },
    { id: 'timeline' as const, label: 'Timeline', icon: History, count: timeline.length },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0 mt-0.5">
            <Ship className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold font-mono text-ink-1">{shipment.reference}</h1>
              <ShipmentStatusChip status={shipment.status} />
              {openErrors > 0 && (
                <button
                  type="button"
                  onClick={() => setTab('discrepancies')}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-500/25 transition-colors"
                >
                  <AlertOctagon className="w-3 h-3" />
                  <span>
                    {openErrors} error{openErrors > 1 ? 's' : ''}
                  </span>
                </button>
              )}
              {openWarnings > 0 && (
                <button
                  type="button"
                  onClick={() => setTab('discrepancies')}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 transition-colors"
                >
                  <AlertTriangle className="w-3 h-3" />
                  <span>
                    {openWarnings} warning{openWarnings > 1 ? 's' : ''}
                  </span>
                </button>
              )}
            </div>
            <p className="mt-1 text-sm text-ink-3 font-bengali">
              {shipment.buyer_name || 'Buyer not set'}
              {shipment.lc_number ? ` · LC ${shipment.lc_number}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/shipments/${shipment.id}/report`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface-2 hover:bg-white/[0.06] px-3.5 py-2 text-xs font-medium text-ink-1 transition-colors"
          >
            <Printer className="w-3.5 h-3.5 text-emerald-500" />
            <span>Bank Pack (PDF)</span>
          </Link>
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface-2 hover:bg-white/[0.06] px-3.5 py-2 text-xs font-medium text-ink-1 transition-colors"
          >
            <Pencil className="w-3.5 h-3.5 text-emerald-500" />
            <span>Edit details</span>
          </button>
          {shipment.status !== 'shipped' && shipment.status !== 'closed' && (
            <button
              type="button"
              disabled={busyAction}
              onClick={() => void patchShipment({ status: 'shipped' })}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/30 bg-sky-500/10 hover:bg-sky-500/20 px-3.5 py-2 text-xs font-medium text-sky-200 transition-colors"
            >
              <Ship className="w-3.5 h-3.5" />
              <span>Mark shipped</span>
            </button>
          )}
          {shipment.status !== 'closed' && (
            <button
              type="button"
              disabled={busyAction}
              onClick={() => void patchShipment({ status: 'closed' })}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface-2 hover:bg-white/[0.06] px-3.5 py-2 text-xs font-medium text-ink-2 hover:text-ink-1 transition-colors"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>Close shipment</span>
            </button>
          )}
        </div>
      </div>

      {/* Milestone progress stepper */}
      <ShipmentMilestoneStepper
        shipmentStatus={shipment.status}
        documents={documents}
        openErrorCount={openErrors}
      />

      {/* Tab navigation */}
      <div className="flex items-center gap-1 border-b border-line overflow-x-auto">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
                active
                  ? 'border-emerald-400 text-emerald-300'
                  : 'border-transparent text-ink-3 hover:text-ink-1'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{t.label}</span>
              {t.count !== null && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono ${
                    t.alertTone === 'error'
                      ? 'bg-rose-500/20 text-rose-300'
                      : t.alertTone === 'warning'
                        ? 'bg-amber-500/20 text-amber-300'
                        : active
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-surface-2 text-ink-3'
                  }`}
                >
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-surface-1 border border-line p-4 sm:p-5 space-y-2">
              <div className="flex items-center gap-2 text-xs text-ink-3">
                <Landmark className="w-3.5 h-3.5 text-emerald-400" />
                <span>Linked LC</span>
              </div>
              {shipment.lc_id && shipment.lc_number ? (
                <>
                  <Link
                    href={`/bonds/lc/${shipment.lc_id}`}
                    className="inline-flex items-center gap-1.5 font-mono text-base font-semibold text-emerald-400 hover:underline"
                  >
                    <span>{shipment.lc_number}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                  <div className="text-xs text-ink-3">
                    Remaining:{' '}
                    <span className="font-mono text-ink-1">
                      {formatMoney(shipment.lc_remaining, shipment.lc_currency)}
                    </span>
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
                  className="mt-1 w-full rounded-lg bg-surface-2 border border-line-strong px-2.5 py-2 text-xs text-ink-1"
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

            <div className="rounded-2xl bg-surface-1 border border-line p-4 sm:p-5 space-y-2">
              <div className="flex items-center gap-2 text-xs text-ink-3">
                <CalendarClock className="w-3.5 h-3.5 text-amber-400" />
                <span>Planned ship date</span>
              </div>
              <div className="text-base font-semibold text-ink-1">
                {formatDhakaDate(shipment.planned_ship_date)}
              </div>
              <div
                className={`text-xs font-mono ${
                  daysLeft !== null && daysLeft < 0
                    ? 'text-rose-400'
                    : daysLeft !== null && daysLeft <= 7
                      ? 'text-amber-300'
                      : 'text-ink-3'
                }`}
              >
                {daysLeft === null
                  ? 'No ship date set'
                  : daysLeft < 0
                    ? `${Math.abs(daysLeft)} day(s) past`
                    : `${daysLeft} day(s) left`}
              </div>
            </div>

            <div className="rounded-2xl bg-surface-1 border border-line p-4 sm:p-5 space-y-2">
              <div className="flex items-center gap-2 text-xs text-ink-3">
                <Navigation className="w-3.5 h-3.5 text-sky-400" />
                <span>Route &amp; POs</span>
              </div>
              <div className="text-sm font-medium text-ink-1 flex items-center gap-1.5 flex-wrap">
                <span>{shipment.port_of_loading || '—'}</span>
                <ArrowRight className="w-3.5 h-3.5 text-ink-3" />
                <span>{shipment.port_of_discharge || '—'}</span>
              </div>
              <div className="text-xs font-mono text-ink-3 truncate">
                PO: {shipment.po_numbers.length > 0 ? shipment.po_numbers.join(', ') : '—'}
              </div>
            </div>
          </div>

          <section className="rounded-2xl bg-surface-1 border border-line overflow-hidden">
            <div className="px-5 py-4 border-b border-line bg-surface-2/40 flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-ink-1 flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-emerald-400" />
                <span>Required Documents Checklist</span>
              </h2>
              <button
                type="button"
                onClick={() => setTab('documents')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 hover:text-emerald-300"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                <span>Upload documents</span>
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
                    className="px-5 py-3.5 flex items-center justify-between gap-3 text-sm hover:bg-white/[0.015] transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      {item.extractableType ? (
                        <span className="text-ink-1 font-medium">{item.label}</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void toggleManualItem(item.label)}
                          className="inline-flex items-center gap-2.5 text-ink-1 hover:text-emerald-300 transition-colors"
                        >
                          {manualChecked ? (
                            <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0" />
                          ) : (
                            <Square className="w-4 h-4 text-ink-3 shrink-0" />
                          )}
                          <span className={manualChecked ? 'line-through text-ink-3' : ''}>
                            {item.label}
                          </span>
                        </button>
                      )}
                    </div>

                    <div>
                      {item.extractableType ? (
                        matchedDoc ? (
                          <div className="flex items-center gap-2.5">
                            <DocStatusChip status={matchedDoc.status} />
                            <Link
                              href={`/documents/${matchedDoc.id}/review`}
                              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300"
                            >
                              <span>Open</span>
                              <ExternalLink className="w-3 h-3" />
                            </Link>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setTab('documents')}
                            className="inline-flex items-center gap-1.5 text-xs px-3 py-1 rounded-lg border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-amber-200 transition-colors"
                          >
                            <UploadCloud className="w-3.5 h-3.5" />
                            <span>Missing — Upload</span>
                          </button>
                        )
                      ) : (
                        <span
                          className={`text-xs px-2 py-0.5 rounded-md border ${
                            manualChecked
                              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                              : 'bg-surface-2 border-line text-ink-3'
                          }`}
                        >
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
            <section className="rounded-2xl bg-surface-1 border border-line p-5 space-y-1.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-ink-3 flex items-center gap-1.5">
                <StickyNote className="w-3.5 h-3.5" />
                <span>Notes</span>
              </div>
              <p className="text-sm text-ink-2 whitespace-pre-wrap leading-relaxed">
                {shipment.notes}
              </p>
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
          canDelete={canDeleteDocs}
        />
      )}

      {tab === 'discrepancies' && (
        <ShipmentDiscrepanciesPanel shipmentId={shipment.id} initialFindings={discrepancies} />
      )}

      {tab === 'timeline' && (
        <section className="rounded-2xl bg-surface-1 border border-line overflow-hidden">
          <div className="px-5 py-4 border-b border-line bg-surface-2/40 flex items-center gap-2">
            <History className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-semibold text-ink-1">Activity Timeline</h2>
          </div>
          {timeline.length === 0 ? (
            <div className="p-8 text-center text-xs text-ink-3">
              No activity recorded for this shipment yet.
            </div>
          ) : (
            <div className="divide-y divide-line">
              {timeline.map((ev) => (
                <div
                  key={ev.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 h-6 rounded-md bg-surface-2 border border-line flex items-center justify-center text-ink-3 shrink-0">
                      <Activity className="w-3 h-3" />
                    </span>
                    <span className="font-mono text-ink-1 truncate">{ev.action}</span>
                  </div>
                  <span className="text-ink-3 font-mono shrink-0">
                    {formatDhakaDate(ev.created_at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {editOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit shipment details"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEditOpen(false)}
        >
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="max-w-lg w-full rounded-2xl bg-surface-1 border border-line-strong p-6 space-y-4 shadow-2xl animate-scale-up"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink-1">
                Edit Shipment — <span className="font-mono">{shipment.reference}</span>
              </h2>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                aria-label="Close modal"
                className="p-1 text-ink-3 hover:text-ink-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium text-ink-2 mb-1">Buyer name</label>
                <input
                  type="text"
                  value={editBuyer}
                  onChange={(e) => setEditBuyer(e.target.value)}
                  className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
                />
              </div>
              <div>
                <label className="block font-medium text-ink-2 mb-1">Linked LC</label>
                <select
                  value={editLcId}
                  onChange={(e) => setEditLcId(e.target.value)}
                  className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
                >
                  <option value="">None</option>
                  {openLcs.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.lc_number}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-ink-2 mb-1">Planned ship date</label>
                <input
                  type="date"
                  value={editShipDate}
                  onChange={(e) => setEditShipDate(e.target.value)}
                  className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
                />
              </div>
              <div>
                <label className="block font-medium text-ink-2 mb-1">PO numbers (comma-separated)</label>
                <input
                  type="text"
                  value={editPos}
                  onChange={(e) => setEditPos(e.target.value)}
                  className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-ink-2 mb-1">Port of loading</label>
                <input
                  type="text"
                  value={editPol}
                  onChange={(e) => setEditPol(e.target.value)}
                  className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
                />
              </div>
              <div>
                <label className="block font-medium text-ink-2 mb-1">Port of discharge</label>
                <input
                  type="text"
                  value={editPod}
                  onChange={(e) => setEditPod(e.target.value)}
                  className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-ink-2 mb-1">Notes</label>
                <textarea
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-line">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="rounded-xl border border-line-strong px-4 py-2 text-xs text-ink-2 hover:text-ink-1"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyAction}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs px-4 py-2 transition-colors"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{busyAction ? 'Saving...' : 'Save changes'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
