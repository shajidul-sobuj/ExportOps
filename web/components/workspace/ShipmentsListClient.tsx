'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowUpRight,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  FileCheck2,
  Globe2,
  Landmark,
  LayoutGrid,
  LayoutList,
  MapPin,
  Package,
  PackageCheck,
  PackagePlus,
  Printer,
  Search,
  Ship,
  Tag,
} from 'lucide-react';
import { ShipmentStatusChip } from '@/components/domain/StatusChip';
import ExportRouteMap, { resolvePortPoint } from '@/components/workspace/ExportRouteMap';
import VesselTelemetryView from '@/components/workspace/VesselTelemetryView';
import { daysUntilDhaka, formatDhakaDate } from '@/lib/format';
import { sanitizeCsvCell } from '@/lib/security/csv';
import type { ShipmentStatus } from '@/lib/documents/constants';

export interface ShipmentListRow {
  id: string;
  reference: string;
  buyer_name: string | null;
  po_numbers: string[];
  status: ShipmentStatus;
  port_of_loading: string | null;
  port_of_discharge: string | null;
  planned_ship_date: string | null;
  lc_number: string | null;
  docs_confirmed: number;
  docs_total: number;
  open_errors: number;
  open_warnings: number;
}

function progressPctFor(status: ShipmentStatus): number {
  switch (status) {
    case 'draft':
      return 18;
    case 'in_progress':
      return 45;
    case 'ready_to_ship':
      return 74;
    case 'shipped':
      return 90;
    case 'closed':
      return 100;
    default:
      return 35;
  }
}

export default function ShipmentsListClient({
  initialShipments,
}: {
  initialShipments: ShipmentListRow[];
}) {
  const [viewMode, setViewMode] = useState<'tracking' | 'vessel' | 'grid' | 'table'>('tracking');
  const [detailTab, setDetailTab] = useState<'overview' | 'compliance' | 'documents'>('overview');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedId, setSelectedId] = useState<string>(initialShipments[0]?.id ?? '');

  const stats = useMemo(() => {
    let inProgress = 0;
    let ready = 0;
    let withErrors = 0;
    for (const s of initialShipments) {
      if (s.status === 'in_progress' || s.status === 'draft') inProgress += 1;
      else if (s.status === 'ready_to_ship') ready += 1;
      if (s.open_errors > 0) withErrors += 1;
    }
    return { total: initialShipments.length, inProgress, ready, withErrors };
  }, [initialShipments]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return initialShipments.filter((s) => {
      if (statusFilter === 'errors') {
        if (s.open_errors === 0) return false;
      } else if (statusFilter !== 'all' && s.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.reference.toLowerCase().includes(q) ||
        (s.buyer_name ?? '').toLowerCase().includes(q) ||
        (s.lc_number ?? '').toLowerCase().includes(q) ||
        (s.port_of_loading ?? '').toLowerCase().includes(q) ||
        (s.port_of_discharge ?? '').toLowerCase().includes(q) ||
        s.po_numbers.some((po) => po.toLowerCase().includes(q))
      );
    });
  }, [initialShipments, query, statusFilter]);

  const selected = useMemo(() => {
    if (filtered.length === 0) return null;
    return filtered.find((s) => s.id === selectedId) ?? filtered[0];
  }, [filtered, selectedId]);

  function handleExportCsv() {
    const headers = [
      'Reference',
      'Buyer',
      'PO Numbers',
      'LC',
      'Port of Loading',
      'Port of Discharge',
      'Planned Ship Date',
      'Status',
      'Open Errors',
      'Open Warnings',
      'Docs Confirmed',
      'Docs Total',
    ];
    const lines = [
      headers.map(sanitizeCsvCell).join(','),
      ...filtered.map((s) =>
        [
          s.reference,
          s.buyer_name ?? '',
          s.po_numbers.join('; '),
          s.lc_number ?? '',
          s.port_of_loading ?? '',
          s.port_of_discharge ?? '',
          s.planned_ship_date ?? '',
          s.status,
          s.open_errors,
          s.open_warnings,
          s.docs_confirmed,
          s.docs_total,
        ]
          .map(sanitizeCsvCell)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `exportops-shipments-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      {/* Top Action Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#D2E3AA]/60 dark:bg-[#165144]/40 border border-[#165144]/20 flex items-center justify-center text-[#165144] dark:text-[#D2E3AA] shrink-0">
            <Ship className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold font-display text-ink-1">
                Shipment Tracking
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-surface-2 border border-line text-[11px] font-mono text-ink-2">
                {stats.total} shipments
              </span>
            </div>
            <p className="text-xs text-ink-3 mt-0.5">
              Track global export routes, vessel cut-offs, and pre-shipment compliance.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* View mode switcher */}
          <div className="inline-flex rounded-xl bg-surface-2 border border-line p-1 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('tracking')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-colors ${
                viewMode === 'tracking'
                  ? 'bg-[#165144] text-white dark:bg-[#41B784] dark:text-[#0b1612] shadow-sm'
                  : 'text-ink-3 hover:text-ink-1'
              }`}
            >
              <Globe2 className="w-3.5 h-3.5" />
              <span>Map View</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('vessel')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-colors ${
                viewMode === 'vessel'
                  ? 'bg-[#165144] text-white dark:bg-[#41B784] dark:text-[#0b1612] shadow-sm'
                  : 'text-ink-3 hover:text-ink-1'
              }`}
            >
              <Ship className="w-3.5 h-3.5" />
              <span>Vessel</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-colors ${
                viewMode === 'grid'
                  ? 'bg-[#165144] text-white dark:bg-[#41B784] dark:text-[#0b1612] shadow-sm'
                  : 'text-ink-3 hover:text-ink-1'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Grid</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-colors ${
                viewMode === 'table'
                  ? 'bg-[#165144] text-white dark:bg-[#41B784] dark:text-[#0b1612] shadow-sm'
                  : 'text-ink-3 hover:text-ink-1'
              }`}
            >
              <LayoutList className="w-3.5 h-3.5" />
              <span>Table</span>
            </button>
          </div>

          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface-1 hover:bg-surface-2 disabled:opacity-40 text-ink-1 font-medium text-xs px-3.5 py-2 transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784]" />
            <span>CSV</span>
          </button>

          <Link
            href="/shipments/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612] font-semibold text-xs px-4 py-2 transition-colors shadow-sm"
          >
            <PackagePlus className="w-4 h-4" />
            <span>New shipment</span>
          </Link>
        </div>
      </div>

      {/* Empty state when company has zero shipments */}
      {initialShipments.length === 0 ? (
        <div className="rounded-3xl bg-surface-1 border border-line p-12 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#D2E3AA]/60 dark:bg-[#165144]/40 flex items-center justify-center text-[#165144] dark:text-[#D2E3AA] mx-auto">
            <Ship className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <p className="text-base font-semibold text-ink-1">No shipments yet</p>
            <p className="text-xs text-ink-3 max-w-md mx-auto">
              Create your first export shipment to upload commercial invoices, packing lists, B/Ls,
              and track LC deadlines on the global route map.
            </p>
          </div>
          <Link
            href="/shipments/new"
            className="inline-flex items-center gap-2 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612] font-semibold text-xs px-5 py-2.5 transition-colors"
          >
            <PackagePlus className="w-4 h-4" />
            <span>Create your first shipment</span>
          </Link>
        </div>
      ) : viewMode === 'tracking' ? (
        /* ── Split-View Logistics Command Center (Tracking List Left + Unified Map & Tabbed Inspector Right) ── */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Tracking List Pane */}
          <div className="lg:col-span-5 xl:col-span-4 rounded-2xl bg-surface-1 border border-line p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold font-display text-ink-1">Tracking list</h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface-2 border border-line text-[11px] font-mono text-ink-2">
                  <Package className="w-3 h-3 text-ink-3" />
                  <span>{filtered.length}</span>
                </span>
              </div>
              <span className="text-[11px] font-mono text-ink-3">
                {stats.withErrors > 0 ? `${stats.withErrors} flagged` : 'All clear'}
              </span>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search reference, port, buyer, PO..."
                className="w-full rounded-xl bg-surface-2 border border-line pl-9 pr-3 py-2 text-xs text-ink-1 placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-[#165144]/30"
              />
            </div>

            {/* Filter Pills (wraps cleanly with zero edge clipping) */}
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              {[
                { id: 'all', label: `All (${stats.total})` },
                { id: 'errors', label: `Errors (${stats.withErrors})` },
                { id: 'in_progress', label: 'In Progress' },
                { id: 'ready_to_ship', label: `Ready (${stats.ready})` },
                { id: 'shipped', label: 'Shipped' },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setStatusFilter(pill.id)}
                  className={`px-2.5 py-1 rounded-lg font-semibold whitespace-nowrap transition-colors ${
                    statusFilter === pill.id
                      ? 'bg-[#165144] text-white dark:bg-white dark:text-[#141517] shadow-sm'
                      : 'bg-surface-2 text-ink-3 hover:text-ink-1'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            {/* Stacked Route Tracking Cards */}
            <div className="space-y-2.5 max-h-[600px] overflow-y-auto pr-0.5">
              {filtered.length === 0 ? (
                <div className="py-8 text-center text-xs text-ink-3">
                  No shipments match this filter.
                </div>
              ) : (
                filtered.map((s) => {
                  const isActive = selected?.id === s.id;
                  const origin = resolvePortPoint(s.port_of_loading, true);
                  const dest = resolvePortPoint(s.port_of_discharge, false);
                  const dLeft = daysUntilDhaka(s.planned_ship_date);

                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedId(s.id)}
                      className={`w-full text-left rounded-2xl border p-3.5 space-y-3 transition-all ${
                        isActive
                          ? 'bg-surface-2/95 border-[#165144] dark:border-[#41B784] ring-1 ring-[#165144]/20 dark:ring-[#41B784]/25 shadow-sm'
                          : 'bg-surface-2/40 hover:bg-surface-2/80 border-line'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-ink-1 truncate">
                          {s.reference}
                        </span>
                        <ShipmentStatusChip status={s.status} />
                      </div>

                      {/* Symmetric Origin ──── Ship · 5d ──── Dest track */}
                      <div className="flex items-center gap-2 text-[11px] font-mono">
                        <span className="font-bold text-ink-1 shrink-0">{origin.code}</span>
                        <span className="flex-1 h-px bg-line-strong" />
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-1 border border-line text-[10px] text-ink-2 shrink-0">
                          <Ship className="w-3 h-3 text-[#165144] dark:text-[#41B784]" />
                          <span>
                            {dLeft === null
                              ? 'TBD'
                              : dLeft < 0
                                ? `${Math.abs(dLeft)}d late`
                                : `${dLeft}d`}
                          </span>
                        </span>
                        <span className="flex-1 h-px bg-line-strong" />
                        <span className="font-bold text-ink-1 shrink-0">{dest.code}</span>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <div className="min-w-0">
                          <div className="font-medium text-ink-1 truncate">
                            {origin.label.split(',')[0]}
                          </div>
                          <div className="text-ink-3 truncate font-bengali">
                            {s.buyer_name || 'Buyer not set'}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-medium text-ink-1 truncate max-w-[130px]">
                            {dest.label.split(',')[0]}
                          </div>
                          <div className="text-ink-3 font-mono">
                            Cut-off {formatDhakaDate(s.planned_ship_date)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-line/70 text-[10px] font-mono">
                        <span className="text-ink-3 truncate">
                          {s.lc_number ? `LC ${s.lc_number}` : 'No LC linked'} · {s.docs_confirmed}/{s.docs_total} docs
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {s.open_errors > 0 ? (
                            <span className="px-1.5 py-0.5 rounded bg-[#DD5555]/15 text-[#DD5555] font-semibold">
                              {s.open_errors} ERR
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded bg-[#41B784]/15 text-[#165144] dark:text-[#41B784] font-semibold">
                              0 ERR
                            </span>
                          )}
                          {s.open_warnings > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-[#EFC352]/25 text-[#9a6b00] dark:text-[#EFC352] font-semibold">
                              {s.open_warnings} W
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Pane: Unified Seamless Map + Tabbed Shipment Inspector */}
          <div className="lg:col-span-7 xl:col-span-8 min-w-0">
            {selected ? (
              (() => {
                const origin = resolvePortPoint(selected.port_of_loading, true);
                const dest = resolvePortPoint(selected.port_of_discharge, false);
                const dLeft = daysUntilDhaka(selected.planned_ship_date);
                const routePct = progressPctFor(selected.status);
                const barColor =
                  selected.open_errors > 0
                    ? '#DD5555'
                    : selected.status === 'ready_to_ship' || selected.status === 'shipped'
                      ? '#41B784'
                      : '#EFC352';

                return (
                  <div className="rounded-2xl bg-surface-1 border border-line overflow-hidden shadow-sm">
                    {/* Edge-to-edge Real-Geography Dotted World Map */}
                    <ExportRouteMap
                      embedded
                      portOfLoading={selected.port_of_loading}
                      portOfDischarge={selected.port_of_discharge}
                      status={selected.status}
                      openErrors={selected.open_errors}
                      reference={selected.reference}
                      daysLeft={dLeft}
                    />

                    {/* Reference-style Tab Strip directly under map */}
                    <div className="border-y border-line px-5 bg-surface-1 flex items-center justify-between gap-4 overflow-x-auto">
                      <div className="flex items-center gap-6 text-xs font-medium">
                        {[
                          { id: 'overview' as const, label: 'Overview' },
                          {
                            id: 'compliance' as const,
                            label: `Compliance${selected.open_errors > 0 ? ` (${selected.open_errors})` : ''}`,
                          },
                          {
                            id: 'documents' as const,
                            label: `Documents (${selected.docs_confirmed}/${selected.docs_total})`,
                          },
                        ].map((tab) => {
                          const active = detailTab === tab.id;
                          return (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setDetailTab(tab.id)}
                              className={`relative py-3 whitespace-nowrap transition-colors ${
                                active
                                  ? 'text-ink-1 font-semibold'
                                  : 'text-ink-3 hover:text-ink-1'
                              }`}
                            >
                              {tab.label}
                              {active && (
                                <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[#165144] dark:bg-[#41B784]" />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      <div className="hidden sm:flex items-center gap-2 py-2 shrink-0">
                        <Link
                          href={`/shipments/${selected.id}/report`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface-2 hover:bg-surface-1 px-2.5 py-1.5 text-[11px] font-medium text-ink-1 transition-colors"
                        >
                          <Printer className="w-3 h-3 text-[#165144] dark:text-[#41B784]" />
                          <span>Bank Pack</span>
                        </Link>
                        <Link
                          href={`/shipments/${selected.id}`}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612] font-semibold text-[11px] px-3 py-1.5 transition-colors"
                        >
                          <span>Open Workspace</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </Link>
                      </div>
                    </div>

                    {/* Tabbed Inspector Body */}
                    <div className="p-5 space-y-4">
                      {/* Header Row */}
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h2 className="text-base sm:text-lg font-bold font-mono text-ink-1">
                            {selected.reference}
                          </h2>
                          <ShipmentStatusChip status={selected.status} />
                          {selected.lc_number && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-2 border border-line text-[11px] font-mono text-ink-2">
                              <Landmark className="w-3 h-3 text-[#165144] dark:text-[#41B784]" />
                              <span>{selected.lc_number}</span>
                            </span>
                          )}
                        </div>

                        <div className="flex sm:hidden items-center gap-2">
                          <Link
                            href={`/shipments/${selected.id}/report`}
                            className="inline-flex items-center gap-1 rounded-lg border border-line-strong bg-surface-2 px-2.5 py-1 text-[11px] font-medium text-ink-1"
                          >
                            <Printer className="w-3 h-3" />
                            <span>PDF</span>
                          </Link>
                          <Link
                            href={`/shipments/${selected.id}`}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#165144] text-white dark:bg-[#41B784] dark:text-[#0b1612] font-semibold text-[11px] px-3 py-1"
                          >
                            <span>Open</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </Link>
                        </div>
                      </div>

                      {detailTab === 'overview' && (
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                          {/* Left: Framed Vessel Freight Card (matching Image 1 bottom-left visual) */}
                          <div className="md:col-span-4 rounded-xl bg-surface-2/60 border border-line p-3 space-y-2.5">
                            <div className="relative h-20 rounded-lg overflow-hidden bg-[#062426] border border-white/10">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src="/images/vessel-telemetry.jpg"
                                alt=""
                                aria-hidden="true"
                                className="w-full h-full object-cover object-center opacity-90"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-[#04181a]/85 via-transparent to-transparent" />
                              <span className="absolute bottom-1.5 left-2 px-1.5 py-0.5 rounded bg-black/50 backdrop-blur-sm text-[10px] font-mono text-[#D2E3AA]">
                                Ocean · {origin.code} → {dest.code}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-ink-1 truncate font-bengali">
                                {selected.buyer_name || 'Buyer not assigned'}
                              </div>
                              <div className="text-[11px] text-ink-3 font-mono truncate mt-0.5">
                                {selected.po_numbers.length > 0
                                  ? `PO ${selected.po_numbers.slice(0, 2).join(', ')}`
                                  : 'No PO tags linked'}
                              </div>
                            </div>
                          </div>

                          {/* Center: Multi-Segment Route Progress Track (matching Image 1 center) */}
                          <div className="md:col-span-5 space-y-3">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-ink-1">Route</span>
                              <span className="font-mono text-[10px] uppercase tracking-wider text-ink-3">
                                {dLeft === null
                                  ? 'Unscheduled'
                                  : dLeft < 0
                                    ? `Overdue ${Math.abs(dLeft)}d`
                                    : `${dLeft}d to cut-off`}
                              </span>
                            </div>

                            {/* Segmented glowing progress track */}
                            <div className="relative flex items-center gap-1 h-3">
                              <div className="h-1.5 flex-1 rounded-full bg-surface-2 overflow-hidden relative">
                                <div
                                  className="h-full rounded-full transition-all"
                                  style={{ width: `${routePct}%`, backgroundColor: barColor }}
                                />
                              </div>
                              <span
                                className="absolute w-3 h-3 rounded-full border-2 border-surface-1 shadow-md transition-all"
                                style={{
                                  left: `calc(${Math.min(96, Math.max(4, routePct))}% - 6px)`,
                                  backgroundColor: barColor,
                                }}
                              />
                            </div>

                            <div className="flex items-start justify-between gap-3 text-xs pt-0.5">
                              <div className="min-w-0">
                                <div className="font-mono font-bold text-ink-1 flex items-center gap-1.5">
                                  <span className="w-2 h-2 rounded-full bg-[#D2E3AA] border border-[#165144]" />
                                  <span>{origin.code}</span>
                                </div>
                                <div className="text-[11px] text-ink-3 truncate mt-0.5">
                                  {origin.label}
                                </div>
                              </div>
                              <div className="text-right min-w-0">
                                <div className="font-mono font-bold text-ink-1 inline-flex items-center gap-1.5">
                                  <span>{dest.code}</span>
                                  <span className="w-2 h-2 rounded-full bg-[#41B784]" />
                                </div>
                                <div className="text-[11px] text-ink-3 truncate mt-0.5">
                                  {dest.label}
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Right: Compact Stacked Metrics (matching Image 1 Estimate & Cost tiles) */}
                          <div className="md:col-span-3 space-y-2.5">
                            <div className="rounded-xl bg-surface-2/60 border border-line p-3 space-y-1">
                              <div className="text-[10px] text-ink-3 flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                <span>Planned Cut-Off</span>
                              </div>
                              <div className="font-mono text-xs font-bold text-ink-1">
                                {formatDhakaDate(selected.planned_ship_date)}
                              </div>
                            </div>

                            <div className="rounded-xl bg-surface-2/60 border border-line p-3 space-y-1">
                              <div className="text-[10px] text-ink-3 flex items-center gap-1">
                                <FileCheck2 className="w-3 h-3" />
                                <span>Docs &amp; Checks</span>
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-xs font-bold text-ink-1">
                                  {selected.docs_confirmed}/{selected.docs_total}
                                </span>
                                {selected.open_errors > 0 ? (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#DD5555]">
                                    <AlertOctagon className="w-3 h-3" />
                                    {selected.open_errors} err
                                  </span>
                                ) : selected.open_warnings > 0 ? (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9a6b00] dark:text-[#EFC352]">
                                    <AlertTriangle className="w-3 h-3" />
                                    {selected.open_warnings} warn
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#165144] dark:text-[#41B784]">
                                    <CheckCircle2 className="w-3 h-3" />
                                    Clear
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {detailTab === 'compliance' && (
                        <div className="rounded-xl bg-surface-2/60 border border-line p-4 flex flex-wrap items-center justify-between gap-4">
                          <div className="space-y-1">
                            <div className="text-xs font-bold text-ink-1">
                              Deterministic Rule Engine (R01–R28)
                            </div>
                            <p className="text-xs text-ink-3">
                              {selected.open_errors > 0
                                ? `${selected.open_errors} open error${selected.open_errors > 1 ? 's' : ''} and ${selected.open_warnings} warning${selected.open_warnings === 1 ? '' : 's'} blocking bank submission.`
                                : selected.open_warnings > 0
                                  ? `Zero blocking errors · ${selected.open_warnings} advisory warning${selected.open_warnings === 1 ? '' : 's'} to verify.`
                                  : 'All 28 cross-document compliance rules are clear for bank presentation.'}
                            </p>
                          </div>
                          <Link
                            href={`/shipments/${selected.id}`}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:text-[#0b1612] text-white font-semibold text-xs px-3.5 py-2 transition-colors"
                          >
                            <span>Inspect Full Rule Matrix</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      )}

                      {detailTab === 'documents' && (
                        <div className="rounded-xl bg-surface-2/60 border border-line p-4 flex flex-wrap items-center justify-between gap-4">
                          <div className="space-y-1">
                            <div className="text-xs font-bold text-ink-1">
                              {selected.docs_confirmed} of {selected.docs_total} attached documents confirmed
                            </div>
                            <p className="text-xs text-ink-3">
                              {selected.lc_number
                                ? `Linked to ${selected.lc_number}. Open the shipment workspace to upload Commercial Invoice, Packing List, B/L, or UD.`
                                : 'No LC linked yet. Upload or attach an LC inside the shipment workspace.'}
                            </p>
                          </div>
                          <Link
                            href={`/shipments/${selected.id}`}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface-1 hover:bg-surface-2 text-ink-1 font-semibold text-xs px-3.5 py-2 transition-colors"
                          >
                            <span>Manage Documents</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()
            ) : null}
          </div>
        </div>
      ) : viewMode === 'vessel' ? (
        /* ── Deep-Teal 3D Vessel Telemetry & Tick-Mark Readiness Schedule ── */
        <div className="space-y-4">
          <div className="rounded-2xl bg-surface-1 border border-line p-3.5 flex flex-col md:flex-row md:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter vessels by reference, buyer, LC, or port..."
                className="w-full rounded-xl bg-surface-2 border border-line pl-10 pr-3.5 py-2 text-xs text-ink-1 placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-[#165144]/30"
              />
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-[11px]">
              {[
                { id: 'all', label: `All (${stats.total})` },
                { id: 'errors', label: `Errors (${stats.withErrors})` },
                { id: 'in_progress', label: 'In Progress' },
                { id: 'ready_to_ship', label: `Ready (${stats.ready})` },
                { id: 'shipped', label: 'Shipped' },
              ].map((pill) => (
                <button
                  key={`v-${pill.id}`}
                  type="button"
                  onClick={() => setStatusFilter(pill.id)}
                  className={`px-2.5 py-1.5 rounded-lg font-semibold whitespace-nowrap transition-colors ${
                    statusFilter === pill.id
                      ? 'bg-[#165144] text-white dark:bg-white dark:text-[#141517]'
                      : 'bg-surface-2 text-ink-3 hover:text-ink-1'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-2xl bg-surface-1 border border-line p-10 text-center text-xs text-ink-3">
              No shipments match your current search or filter.
            </div>
          ) : (
            <VesselTelemetryView
              shipments={filtered}
              selectedId={selected?.id}
              onSelectId={setSelectedId}
            />
          )}
        </div>
      ) : viewMode === 'grid' ? (
        /* ── MarineX Fleet Card Grid View ── */
        <div className="space-y-4">
          <div className="rounded-2xl bg-surface-1 border border-line p-3.5 flex flex-col md:flex-row md:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search reference, buyer, LC, PO, or port..."
                className="w-full rounded-xl bg-surface-2 border border-line pl-10 pr-3.5 py-2 text-xs text-ink-1 placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-[#165144]/30"
              />
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-[11px]">
              {[
                { id: 'all', label: `All (${stats.total})` },
                { id: 'errors', label: `Errors (${stats.withErrors})` },
                { id: 'in_progress', label: 'In Progress' },
                { id: 'ready_to_ship', label: `Ready (${stats.ready})` },
                { id: 'shipped', label: 'Shipped' },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setStatusFilter(pill.id)}
                  className={`px-2.5 py-1.5 rounded-lg font-semibold whitespace-nowrap transition-colors ${
                    statusFilter === pill.id
                      ? 'bg-[#165144] text-white dark:bg-white dark:text-[#141517]'
                      : 'bg-surface-2 text-ink-3 hover:text-ink-1'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-2xl bg-surface-1 border border-line p-10 text-center text-xs text-ink-3">
              No shipments match your current search or filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {filtered.map((s) => {
                const origin = resolvePortPoint(s.port_of_loading, true);
                const dest = resolvePortPoint(s.port_of_discharge, false);
                const dLeft = daysUntilDhaka(s.planned_ship_date);
                const pct = progressPctFor(s.status);
                const barColor =
                  s.open_errors > 0
                    ? '#DD5555'
                    : s.status === 'ready_to_ship' || s.status === 'shipped'
                      ? '#41B784'
                      : '#EFC352';

                return (
                  <Link
                    key={s.id}
                    href={`/shipments/${s.id}`}
                    className="group rounded-2xl bg-surface-1 border border-line hover:border-[#165144] dark:hover:border-[#41B784] p-4 flex flex-col justify-between gap-3.5 transition-colors"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-mono text-sm font-bold text-ink-1 group-hover:text-[#165144] dark:group-hover:text-[#41B784] truncate transition-colors">
                            {s.reference}
                          </div>
                          <div className="text-[11px] text-ink-3 truncate mt-0.5 font-bengali">
                            {s.buyer_name || 'Buyer not assigned'}
                          </div>
                        </div>
                        <ShipmentStatusChip status={s.status} />
                      </div>

                      {/* Dotted Route Line */}
                      <div className="rounded-xl bg-surface-2/70 border border-line px-3 py-2.5 space-y-1.5">
                        <div className="flex items-center gap-2 text-[11px] font-mono">
                          <span className="font-bold text-ink-1">{origin.code}</span>
                          <span
                            aria-hidden="true"
                            className="flex-1 border-b border-dotted border-ink-3/60"
                          />
                          <Ship className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784] shrink-0" />
                          <span
                            aria-hidden="true"
                            className="flex-1 border-b border-dotted border-ink-3/60"
                          />
                          <span className="font-bold text-ink-1">{dest.code}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[10px] text-ink-3">
                          <span className="inline-flex items-center gap-1 truncate">
                            <MapPin className="w-2.5 h-2.5 shrink-0" />
                            <span className="truncate">{origin.label.split(',')[0]}</span>
                          </span>
                          <span className="truncate text-right">{dest.label.split(',')[0]}</span>
                        </div>
                      </div>

                      {/* Readiness bar */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[10px] font-mono text-ink-3">
                          <span>{s.lc_number ? `LC ${s.lc_number}` : 'No LC linked'}</span>
                          <span>
                            {s.docs_confirmed}/{s.docs_total} docs
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-surface-2 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{ width: `${pct}%`, backgroundColor: barColor }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Footer: Cut-off & Risk Badge */}
                    <div className="pt-2.5 border-t border-line flex items-center justify-between gap-2 text-[11px] font-mono">
                      <span
                        className={
                          dLeft !== null && dLeft < 0
                            ? 'text-[#DD5555] font-semibold'
                            : 'text-ink-2'
                        }
                      >
                        {formatDhakaDate(s.planned_ship_date)}
                      </span>
                      {s.open_errors > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#DD5555]/15 text-[#DD5555] font-semibold text-[10px]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#DD5555]" />
                          {s.open_errors} ERR
                        </span>
                      ) : s.open_warnings > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EFC352]/25 text-[#9a6b00] dark:text-[#EFC352] font-semibold text-[10px]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#EFC352]" />
                          {s.open_warnings} WARN
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#41B784]/15 text-[#165144] dark:text-[#41B784] font-semibold text-[10px]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#41B784]" />
                          Clear
                        </span>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* ── Classic Full Table View ── */
        <div className="rounded-2xl bg-surface-1 border border-line overflow-hidden">
          <div className="p-4 border-b border-line flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by reference, buyer, PO, LC, or port..."
                className="w-full rounded-xl bg-surface-2 border border-line-strong pl-10 pr-3.5 py-2 text-sm text-ink-1 placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-[#165144]/30"
              />
            </div>
            <select
              aria-label="Filter shipments by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2 text-sm text-ink-1"
            >
              <option value="all">All statuses ({stats.total})</option>
              <option value="errors">Open errors ({stats.withErrors})</option>
              <option value="draft">Draft</option>
              <option value="in_progress">In progress</option>
              <option value="ready_to_ship">Ready to ship</option>
              <option value="shipped">Shipped</option>
              <option value="closed">Closed</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-2/60 text-xs text-ink-3 border-b border-line">
                <tr>
                  <th className="text-left px-5 py-3 font-medium">Reference</th>
                  <th className="text-left px-5 py-3 font-medium">Buyer &amp; Route</th>
                  <th className="text-left px-5 py-3 font-medium">LC</th>
                  <th className="text-left px-5 py-3 font-medium">Ship Date</th>
                  <th className="text-left px-5 py-3 font-medium">Status</th>
                  <th className="text-left px-5 py-3 font-medium">Docs / Checks</th>
                  <th className="text-right px-5 py-3 font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-surface-2/50 transition-colors">
                    <td className="px-5 py-3.5">
                      <Link
                        href={`/shipments/${s.id}`}
                        className="font-mono font-semibold text-[#165144] dark:text-[#41B784] hover:underline"
                      >
                        {s.reference}
                      </Link>
                      {s.po_numbers.length > 0 && (
                        <div className="text-[11px] text-ink-3 font-mono mt-0.5 flex items-center gap-1">
                          <Tag className="w-3 h-3" />
                          <span>{s.po_numbers.slice(0, 3).join(', ')}</span>
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-ink-1 font-bengali flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-ink-3 shrink-0" />
                        <span>{s.buyer_name || '—'}</span>
                      </div>
                      <div className="text-[11px] text-ink-3 mt-0.5">
                        {s.port_of_loading || 'TBD'} → {s.port_of_discharge || 'TBD'}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-ink-2">
                      {s.lc_number || '—'}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-ink-2">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-ink-3" />
                        {formatDhakaDate(s.planned_ship_date)}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <ShipmentStatusChip status={s.status} />
                    </td>
                    <td className="px-5 py-3.5 text-xs font-mono">
                      <span className="text-ink-2">
                        {s.docs_confirmed}/{s.docs_total}
                      </span>
                      {s.open_errors > 0 && (
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-[#DD5555]/15 text-[#DD5555] font-semibold">
                          {s.open_errors}E
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        href={`/shipments/${s.id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#165144] dark:text-[#41B784] hover:underline"
                      >
                        <span>Open</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Subtle footer summary */}
      {initialShipments.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-3 px-1">
          <span className="inline-flex items-center gap-1.5">
            <Package className="w-3.5 h-3.5" />
            <span>
              Showing {filtered.length} of {stats.total} shipments
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <PackageCheck className="w-3.5 h-3.5 text-[#41B784]" />
            <span>{stats.ready} ready to ship · {stats.withErrors} with open errors</span>
          </span>
        </div>
      )}
    </div>
  );
}
