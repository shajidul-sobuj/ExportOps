'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  Archive,
  CalendarClock,
  CheckSquare,
  ClipboardCheck,
  ExternalLink,
  FileSpreadsheet,
  Files,
  History,
  Landmark,
  LayoutGrid,
  Navigation,
  Pencil,
  Printer,
  Save,
  Search,
  ShieldAlert,
  Ship,
  Square,
  StickyNote,
  Tag,
  UploadCloud,
  User,
  X,
} from 'lucide-react';
import { DocStatusChip, ShipmentStatusChip } from '@/components/domain/StatusChip';
import ShipmentMilestoneStepper from '@/components/domain/ShipmentMilestoneStepper';
import CargoBayBoard from '@/components/workspace/CargoBayBoard';
import ShipmentDocumentsPanel, {
  type ShipmentDocumentItem,
} from '@/components/workspace/ShipmentDocumentsPanel';
import ShipmentDiscrepanciesPanel from '@/components/workspace/ShipmentDiscrepanciesPanel';
import ShipmentExcelSheet from '@/components/workspace/ShipmentExcelSheet';
import type { DiscrepancyItem } from '@/components/domain/FindingCard';
import type { ComplianceSheetRow } from '@/lib/ocr/parse-export-doc';
import type { SchedulerTaskRow } from '@/lib/ocr/excel-sheet';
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

function humanizeAuditAction(action: string): string {
  switch (action) {
    case 'document.processed':
      return 'Document extraction ready for review';
    case 'document.confirm':
      return 'Document confirmed';
    case 'document.upload_init':
      return 'Document uploaded';
    case 'document.reopen':
      return 'Document reopened for review';
    case 'document.delete':
      return 'Document deleted';
    case 'shipment.create':
      return 'Shipment created';
    case 'shipment.update':
      return 'Shipment details updated';
    case 'discrepancy.status':
      return 'Finding status updated';
    default:
      return action
        .replaceAll('.', ' · ')
        .replaceAll('_', ' ')
        .replace(/^\w/, (c) => c.toUpperCase());
  }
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
  initialTab,
  initialSheetRows = [],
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
  initialTab?: 'overview' | 'documents' | 'sheet' | 'discrepancies' | 'timeline';
  initialSheetRows?: ComplianceSheetRow[];
  canDeleteDocs?: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<'overview' | 'documents' | 'sheet' | 'discrepancies' | 'timeline'>(
    initialTab ?? (autoFocusUpload ? 'documents' : 'overview')
  );
  const [checklist, setChecklist] = useState<Record<string, boolean>>(
    shipment.manual_checklist ?? {}
  );
  const [busyAction, setBusyAction] = useState(false);
  const [activityFilter, setActivityFilter] = useState<'all' | 'document' | 'shipment'>('all');
  const [activityQuery, setActivityQuery] = useState('');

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
    { id: 'documents' as const, label: 'Docs & OCR', icon: Files, count: documents.length },
    { id: 'sheet' as const, label: 'Excel Sheet', icon: FileSpreadsheet, count: null },
    {
      id: 'discrepancies' as const,
      label: 'Discrepancies',
      icon: ShieldAlert,
      count: openDiscrepancyTotal,
      alertTone: openErrors > 0 ? 'error' : openWarnings > 0 ? 'warning' : 'neutral',
    },
    { id: 'timeline' as const, label: 'Timeline', icon: History, count: timeline.length },
  ];

  const schedulerTasks: SchedulerTaskRow[] = [
    {
      title: `Shipment ${shipment.reference} created in Control Tower`,
      done: true,
      dueLabel: 'Done',
    },
    ...requiredChecklist.map((req) => {
      const matchedDoc = req.extractableType
        ? documents.find((d) => d.doc_type === req.extractableType)
        : null;
      const done = matchedDoc
        ? matchedDoc.status === 'confirmed' || matchedDoc.status === 'needs_review'
        : Boolean(checklist[req.label]);
      return {
        title: `${req.label} ${done ? 'scanned / verified' : 'missing — upload & OCR scan'}`,
        done,
        dueLabel: shipment.planned_ship_date ? formatDhakaDate(shipment.planned_ship_date) : 'Pending',
      };
    }),
    {
      title:
        openErrors > 0
          ? `Resolve ${openErrors} open compliance error(s) before vessel cut-off`
          : 'All deterministic compliance checks clear',
      done: openErrors === 0 && documents.length > 0,
      dueLabel: shipment.planned_ship_date ? formatDhakaDate(shipment.planned_ship_date) : 'TBD',
    },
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

      {/* Relay 2-Column Metadata Property Strip + Persistent Right Activity Rail */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_300px] gap-6 items-start">
        {/* Main Center Column */}
        <div className="space-y-5 min-w-0">
          {/* Relay-style 2-Column Property Grid */}
          <div className="rounded-2xl bg-surface-1 border border-line p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 text-xs">
            <div className="flex items-center justify-between sm:justify-start gap-3">
              <span className="w-24 text-[11px] font-semibold uppercase tracking-wider text-ink-3 flex items-center gap-1.5 shrink-0">
                <User className="w-3.5 h-3.5" />
                <span>Buyer</span>
              </span>
              <span className="font-medium text-ink-1 font-bengali truncate">
                {shipment.buyer_name || 'Not assigned'}
              </span>
            </div>

            <div className="flex items-center justify-between sm:justify-start gap-3">
              <span className="w-24 text-[11px] font-semibold uppercase tracking-wider text-ink-3 flex items-center gap-1.5 shrink-0">
                <CalendarClock className="w-3.5 h-3.5" />
                <span>Ship Date</span>
              </span>
              <span className="inline-flex items-center gap-2 font-mono text-ink-1">
                <span>{formatDhakaDate(shipment.planned_ship_date)}</span>
                {daysLeft !== null && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      daysLeft < 0
                        ? 'bg-[#DD5555]/15 text-[#DD5555]'
                        : daysLeft <= 7
                          ? 'bg-[#EFC352]/25 text-[#9a6b00] dark:text-[#EFC352]'
                          : 'bg-[#D2E3AA]/60 text-[#165144] dark:bg-[#165144]/40 dark:text-[#D2E3AA]'
                    }`}
                  >
                    {daysLeft < 0 ? `${Math.abs(daysLeft)}d late` : `${daysLeft}d left`}
                  </span>
                )}
              </span>
            </div>

            <div className="flex items-center justify-between sm:justify-start gap-3">
              <span className="w-24 text-[11px] font-semibold uppercase tracking-wider text-ink-3 flex items-center gap-1.5 shrink-0">
                <Landmark className="w-3.5 h-3.5" />
                <span>Linked LC</span>
              </span>
              {shipment.lc_id && shipment.lc_number ? (
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <Link
                    href={`/bonds/lc/${shipment.lc_id}`}
                    className="inline-flex items-center gap-1 font-mono font-semibold text-[#165144] dark:text-[#41B784] hover:underline truncate"
                  >
                    <span>{shipment.lc_number}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </Link>
                  {shipment.lc_remaining !== null && (
                    <span
                      className={`text-[11px] font-mono ${
                        shipment.lc_remaining < 0
                          ? 'text-[#DD5555] font-semibold'
                          : 'text-ink-3'
                      }`}
                    >
                      {shipment.lc_remaining < 0
                        ? `(Over by ${formatMoney(Math.abs(shipment.lc_remaining), shipment.lc_currency)})`
                        : `(${formatMoney(shipment.lc_remaining, shipment.lc_currency)} left)`}
                    </span>
                  )}
                </div>
              ) : (
                <select
                  aria-label="Link LC"
                  value=""
                  disabled={busyAction}
                  onChange={(e) => {
                    if (e.target.value) void patchShipment({ lc_id: e.target.value });
                  }}
                  className="rounded-lg bg-surface-2 border border-line-strong px-2 py-1 text-xs text-ink-1"
                >
                  <option value="">Link open LC...</option>
                  {openLcs.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.lc_number}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex items-center justify-between sm:justify-start gap-3">
              <span className="w-24 text-[11px] font-semibold uppercase tracking-wider text-ink-3 flex items-center gap-1.5 shrink-0">
                <Navigation className="w-3.5 h-3.5" />
                <span>Route</span>
              </span>
              <span className="text-ink-1 truncate">
                {shipment.port_of_loading || 'TBD'} → {shipment.port_of_discharge || 'TBD'}
              </span>
            </div>

            <div className="sm:col-span-2 flex items-center gap-3 pt-2 border-t border-line">
              <span className="w-24 text-[11px] font-semibold uppercase tracking-wider text-ink-3 flex items-center gap-1.5 shrink-0">
                <Tag className="w-3.5 h-3.5" />
                <span>PO Tags</span>
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {shipment.po_numbers.length === 0 ? (
                  <span className="text-ink-3">No PO numbers linked</span>
                ) : (
                  shipment.po_numbers.map((po) => (
                    <span
                      key={po}
                      className="px-2 py-0.5 rounded-md bg-[#D2E3AA]/50 dark:bg-[#165144]/40 text-[#165144] dark:text-[#D2E3AA] font-mono text-[11px] font-semibold"
                    >
                      PO {po}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>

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
                    t.id === 'timeline' ? 'xl:hidden ' : ''
                  }${
                    active
                      ? 'border-[#165144] dark:border-[#41B784] text-[#165144] dark:text-[#41B784] font-semibold'
                      : 'border-transparent text-ink-3 hover:text-ink-1'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{t.label}</span>
                  {t.count !== null && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono ${
                        t.alertTone === 'error'
                          ? 'bg-[#DD5555]/15 text-[#DD5555]'
                          : t.alertTone === 'warning'
                            ? 'bg-[#EFC352]/25 text-[#9a6b00] dark:text-[#EFC352]'
                            : active
                              ? 'bg-[#D2E3AA]/60 text-[#165144] dark:bg-[#165144]/40 dark:text-[#D2E3AA]'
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

          {/* Arvion-inspired Top-Down Document & Container Bay Visualizer */}
          <CargoBayBoard
            reference={shipment.reference}
            documents={documents}
            openErrors={openErrors}
            openWarnings={openWarnings}
            onUploadClick={() => setTab('documents')}
          />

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

      {tab === 'sheet' && (
        <ShipmentExcelSheet
          shipmentRef={shipment.reference}
          buyerName={shipment.buyer_name}
          plannedShipDate={shipment.planned_ship_date}
          initialRows={initialSheetRows}
          tasks={schedulerTasks}
        />
      )}

      {tab === 'discrepancies' && (
        <ShipmentDiscrepanciesPanel
          shipmentId={shipment.id}
          initialFindings={discrepancies}
          reference={shipment.reference}
          buyerName={shipment.buyer_name}
          lcNumber={shipment.lc_number}
          plannedShipDate={shipment.planned_ship_date}
        />
      )}

          {tab === 'timeline' && (
            <section className="xl:hidden rounded-2xl bg-surface-1 border border-line overflow-hidden">
              <div className="px-5 py-4 border-b border-line bg-surface-2/40 flex items-center gap-2">
                <History className="w-4 h-4 text-[#165144] dark:text-[#41B784]" />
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
        </div>

        {/* Relay-Style Persistent Right-Hand Activities / Timelines Rail (Desktop) */}
        <aside className="hidden xl:flex xl:flex-col rounded-2xl bg-surface-1 border border-line overflow-hidden sticky top-20">
          <div className="p-4 border-b border-line space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink-1 flex items-center gap-2">
                <History className="w-4 h-4 text-[#165144] dark:text-[#41B784]" />
                <span>Activities &amp; Timelines</span>
              </h2>
              <span className="text-[11px] font-mono text-ink-3">{timeline.length}</span>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-ink-3 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={activityQuery}
                onChange={(e) => setActivityQuery(e.target.value)}
                placeholder="Filter activity..."
                className="w-full rounded-xl bg-surface-2 border border-line pl-8 pr-3 py-1.5 text-xs text-ink-1 placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-[#165144]/30"
              />
            </div>

            <div className="flex items-center gap-1.5 text-[11px]">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'document', label: 'Files' },
                  { id: 'shipment', label: 'Updates' },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setActivityFilter(pill.id)}
                  className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                    activityFilter === pill.id
                      ? 'bg-[#165144] text-white dark:bg-[#41B784] dark:text-[#0b1612]'
                      : 'bg-surface-2 text-ink-3 hover:text-ink-1'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 max-h-[540px] overflow-y-auto space-y-4">
            {(() => {
              const filtered = timeline.filter((ev) => {
                if (activityFilter !== 'all' && ev.entity !== activityFilter) return false;
                if (
                  activityQuery.trim() &&
                  !ev.action.toLowerCase().includes(activityQuery.trim().toLowerCase())
                ) {
                  return false;
                }
                return true;
              });
              if (filtered.length === 0) {
                return (
                  <p className="text-xs text-ink-3 text-center py-6">
                    No matching activity entries.
                  </p>
                );
              }
              return (
                <div className="relative pl-5 space-y-4 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:border-l before:border-dashed before:border-line-strong">
                  {filtered.map((ev) => (
                    <div key={ev.id} className="relative text-xs space-y-0.5">
                      <span className="absolute -left-5 top-0.5 w-3.5 h-3.5 rounded-full bg-surface-1 border-2 border-[#165144] dark:border-[#41B784]" />
                      <div className="font-medium text-ink-1 leading-snug">
                        {humanizeAuditAction(ev.action)}
                      </div>
                      <div className="text-[11px] text-ink-3 font-mono">
                        {formatDhakaDate(ev.created_at)}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}

            {/* Quick Attached Files list inside right rail */}
            {documents.length > 0 && (
              <div className="pt-4 border-t border-line space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-3">
                  Attached Files ({documents.length})
                </div>
                <div className="space-y-1.5">
                  {documents.slice(0, 5).map((doc) => (
                    <Link
                      key={doc.id}
                      href={`/documents/${doc.id}/review`}
                      className="flex items-center justify-between gap-2 rounded-xl bg-surface-2/70 hover:bg-[#D2E3AA]/35 dark:hover:bg-[#165144]/35 border border-line px-2.5 py-2 text-xs transition-colors"
                    >
                      <span className="truncate font-medium text-ink-1">
                        {doc.original_filename}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase shrink-0">
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            doc.status === 'confirmed'
                              ? 'bg-[#41B784]'
                              : doc.status === 'failed'
                                ? 'bg-[#DD5555]'
                                : 'bg-[#EFC352]'
                          }`}
                        />
                        <span className="text-ink-3">{doc.status.replace('_', ' ')}</span>
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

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
