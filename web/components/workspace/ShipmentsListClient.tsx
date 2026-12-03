'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  Calendar,
  ChevronRight,
  Clock,
  Download,
  FileCheck2,
  Filter,
  Landmark,
  Package,
  PackageCheck,
  PackagePlus,
  Search,
  Ship,
  Tag,
} from 'lucide-react';
import { ShipmentStatusChip } from '@/components/domain/StatusChip';
import { sanitizeCsvCell } from '@/lib/security/csv';
import type { ShipmentStatus } from '@/lib/documents/constants';

export interface ShipmentListRow {
  id: string;
  reference: string;
  buyer_name: string | null;
  po_numbers: string[];
  status: ShipmentStatus;
  planned_ship_date: string | null;
  lc_number: string | null;
  docs_confirmed: number;
  docs_total: number;
}

function formatDhakaDate(isoDate: string | null): string {
  if (!isoDate) return '—';
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Dhaka',
  });
}

export default function ShipmentsListClient({
  initialShipments,
}: {
  initialShipments: ShipmentListRow[];
}) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const stats = useMemo(() => {
    let inProgress = 0;
    let ready = 0;
    let shipped = 0;
    for (const s of initialShipments) {
      if (s.status === 'in_progress' || s.status === 'draft') inProgress += 1;
      else if (s.status === 'ready_to_ship') ready += 1;
      else if (s.status === 'shipped' || s.status === 'closed') shipped += 1;
    }
    return { total: initialShipments.length, inProgress, ready, shipped };
  }, [initialShipments]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return initialShipments.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.reference.toLowerCase().includes(q) ||
        (s.buyer_name ?? '').toLowerCase().includes(q) ||
        (s.lc_number ?? '').toLowerCase().includes(q) ||
        s.po_numbers.some((po) => po.toLowerCase().includes(q))
      );
    });
  }, [initialShipments, query, statusFilter]);

  function handleExportCsv() {
    const headers = ['Reference', 'Buyer', 'PO Numbers', 'LC', 'Planned Ship Date', 'Status', 'Docs Confirmed', 'Docs Total'];
    const lines = [
      headers.map(sanitizeCsvCell).join(','),
      ...filtered.map((s) =>
        [
          s.reference,
          s.buyer_name ?? '',
          s.po_numbers.join('; '),
          s.lc_number ?? '',
          s.planned_ship_date ?? '',
          s.status,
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
            <Ship className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold font-display text-ink-1">Shipments</h1>
            <p className="mt-0.5 text-sm text-ink-3">
              Track shipping documents, extractions, and compliance checks per shipment.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {filtered.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 rounded-xl border border-line-strong bg-surface-1 hover:bg-surface-2 text-ink-1 font-medium text-sm px-3.5 py-2.5 transition-colors"
            >
              <Download className="w-4 h-4 text-emerald-500" />
              <span>Export CSV</span>
            </button>
          )}
          <Link
            href="/shipments/new"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm px-4 py-2.5 transition-colors shadow-[0_0_20px_rgba(16,185,129,0.18)]"
          >
            <PackagePlus className="w-4 h-4" />
            <span>New shipment</span>
          </Link>
        </div>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: 'Total shipments',
            value: stats.total,
            icon: Package,
            iconClass: 'text-ink-2 bg-surface-2 border-line',
          },
          {
            label: 'In progress / draft',
            value: stats.inProgress,
            icon: Clock,
            iconClass: 'text-amber-400 bg-amber-500/10 border-amber-500/25',
          },
          {
            label: 'Ready to ship',
            value: stats.ready,
            icon: PackageCheck,
            iconClass: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25',
          },
          {
            label: 'Shipped / closed',
            value: stats.shipped,
            icon: Ship,
            iconClass: 'text-sky-400 bg-sky-500/10 border-sky-500/25',
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="rounded-xl bg-surface-1 border border-line p-3.5 flex items-center gap-3"
            >
              <span
                className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${item.iconClass}`}
              >
                <Icon className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="text-lg font-bold font-mono text-ink-1 leading-tight">
                  {item.value}
                </div>
                <div className="text-[11px] text-ink-3 truncate">{item.label}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Search & Filter bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search reference, buyer, LC, or PO number..."
            aria-label="Search shipments"
            className="w-full rounded-xl bg-surface-1 border border-line-strong pl-10 pr-3.5 py-2.5 text-sm text-ink-1 placeholder:text-ink-3/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
          />
        </div>
        <div className="relative flex items-center">
          <Filter className="w-3.5 h-3.5 text-ink-3 absolute left-3 pointer-events-none" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="w-full sm:w-48 rounded-xl bg-surface-1 border border-line-strong pl-9 pr-3 py-2.5 text-sm text-ink-1 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
          >
            <option value="all">All statuses</option>
            <option value="draft">Draft</option>
            <option value="in_progress">In progress</option>
            <option value="ready_to_ship">Ready to ship</option>
            <option value="shipped">Shipped</option>
            <option value="closed">Closed</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-surface-1 border border-line-strong p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400 mx-auto">
            <Ship className="w-6 h-6" />
          </div>
          <p className="text-base font-semibold text-ink-1">
            {initialShipments.length === 0
              ? 'No shipments yet.'
              : 'No shipments match your search or filters.'}
          </p>
          <p className="text-sm text-ink-3 max-w-md mx-auto">
            Create your first shipment to upload commercial invoices, packing lists, and run automated R01–R23 checks.
          </p>
          <div className="pt-2">
            <Link
              href="/shipments/new"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm px-4 py-2.5 transition-colors"
            >
              <PackagePlus className="w-4 h-4" />
              <span>Create shipment</span>
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden md:block rounded-2xl border border-line overflow-hidden bg-surface-1">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-2/80 text-[11px] uppercase tracking-wider text-ink-3 border-b border-line">
                <tr>
                  <th className="px-4 py-3.5 font-semibold">Reference</th>
                  <th className="px-4 py-3.5 font-semibold">Buyer</th>
                  <th className="px-4 py-3.5 font-semibold">LC</th>
                  <th className="px-4 py-3.5 font-semibold">Planned ship</th>
                  <th className="px-4 py-3.5 font-semibold">Status</th>
                  <th className="px-4 py-3.5 font-semibold">Documents</th>
                  <th className="px-4 py-3.5 w-8" aria-label="Open" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((s) => (
                  <tr key={s.id} className="group hover:bg-white/[0.025] transition-colors">
                    <td className="px-4 py-3.5 font-medium">
                      <Link
                        href={`/shipments/${s.id}`}
                        className="text-emerald-400 group-hover:text-emerald-300 hover:underline font-mono font-semibold"
                      >
                        {s.reference}
                      </Link>
                      {s.po_numbers.length > 0 && (
                        <div className="text-[11px] text-ink-3 mt-0.5 inline-flex items-center gap-1 ml-0 block">
                          <Tag className="w-3 h-3 inline mr-1 opacity-70" />
                          <span>PO: {s.po_numbers.join(', ')}</span>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-ink-2 font-bengali">
                      {s.buyer_name || '—'}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-ink-2">
                      {s.lc_number ? (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-surface-2 border border-line">
                          <Landmark className="w-3 h-3 text-emerald-400" />
                          <span>{s.lc_number}</span>
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-ink-2 text-xs">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-ink-3" />
                        <span>{formatDhakaDate(s.planned_ship_date)}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <ShipmentStatusChip status={s.status} />
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-ink-2">
                      <span className="inline-flex items-center gap-1.5">
                        <FileCheck2
                          className={`w-3.5 h-3.5 ${
                            s.docs_total > 0 && s.docs_confirmed === s.docs_total
                              ? 'text-emerald-400'
                              : 'text-ink-3'
                          }`}
                        />
                        <span>
                          {s.docs_confirmed}/{s.docs_total} confirmed
                        </span>
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Link
                        href={`/shipments/${s.id}`}
                        aria-label={`Open shipment ${s.reference}`}
                        className="inline-flex p-1 text-ink-3 group-hover:text-emerald-400"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile stacked cards */}
          <div className="md:hidden space-y-3">
            {filtered.map((s) => (
              <Link
                key={s.id}
                href={`/shipments/${s.id}`}
                className="block rounded-2xl bg-surface-1 border border-line hover:border-line-strong p-4 space-y-2.5 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-emerald-400">{s.reference}</span>
                  <ShipmentStatusChip status={s.status} />
                </div>
                <div className="text-sm text-ink-2 flex items-center gap-1.5 font-bengali">
                  <Building2 className="w-3.5 h-3.5 text-ink-3 shrink-0" />
                  <span className="truncate">{s.buyer_name || 'No buyer set'}</span>
                </div>
                <div className="flex items-center justify-between text-xs text-ink-3 pt-1 border-t border-line/70">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{formatDhakaDate(s.planned_ship_date)}</span>
                  </span>
                  <span className="font-mono inline-flex items-center gap-1">
                    <FileCheck2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>
                      {s.docs_confirmed}/{s.docs_total} confirmed
                    </span>
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
