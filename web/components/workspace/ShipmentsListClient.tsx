'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { PackagePlus, Search } from 'lucide-react';
import { ShipmentStatusChip } from '@/components/domain/StatusChip';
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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return initialShipments.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.reference.toLowerCase().includes(q) ||
        (s.buyer_name ?? '').toLowerCase().includes(q) ||
        s.po_numbers.some((po) => po.toLowerCase().includes(q))
      );
    });
  }, [initialShipments, query, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink-1">Shipments</h1>
          <p className="mt-1 text-sm text-ink-3">
            Track shipping documents, extractions, and compliance checks per shipment.
          </p>
        </div>
        <Link
          href="/shipments/new"
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm px-4 py-2.5 transition-colors"
        >
          <PackagePlus className="w-4 h-4" />
          <span>New shipment</span>
        </Link>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search reference, buyer, or PO number..."
            aria-label="Search shipments"
            className="w-full rounded-lg bg-surface-1 border border-line-strong pl-9 pr-3.5 py-2 text-sm text-ink-1 placeholder:text-ink-3/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
          className="rounded-lg bg-surface-1 border border-line-strong px-3 py-2 text-sm text-ink-1"
        >
          <option value="all">All statuses</option>
          <option value="draft">Draft</option>
          <option value="in_progress">In progress</option>
          <option value="ready_to_ship">Ready to ship</option>
          <option value="shipped">Shipped</option>
          <option value="closed">Closed</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-surface-1 border border-line-strong p-10 text-center space-y-3">
          <p className="text-base font-medium text-ink-1">
            {initialShipments.length === 0
              ? 'No shipments yet.'
              : 'No shipments match your search or filters.'}
          </p>
          <p className="text-sm text-ink-3">
            Create your first shipment to upload commercial invoices and packing lists.
          </p>
          <div className="pt-2">
            <Link
              href="/shipments/new"
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm px-4 py-2 transition-colors"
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
              <thead className="bg-surface-2/80 text-xs uppercase tracking-wider text-ink-3 border-b border-line">
                <tr>
                  <th className="px-4 py-3 font-medium">Reference</th>
                  <th className="px-4 py-3 font-medium">Buyer</th>
                  <th className="px-4 py-3 font-medium">LC</th>
                  <th className="px-4 py-3 font-medium">Planned ship</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Documents</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="px-4 py-3.5 font-medium">
                      <Link
                        href={`/shipments/${s.id}`}
                        className="text-emerald-400 hover:text-emerald-300 hover:underline font-mono"
                      >
                        {s.reference}
                      </Link>
                      {s.po_numbers.length > 0 && (
                        <div className="text-xs text-ink-3 mt-0.5">
                          PO: {s.po_numbers.join(', ')}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-ink-2">{s.buyer_name || '—'}</td>
                    <td className="px-4 py-3.5 font-mono text-xs text-ink-2">
                      {s.lc_number || '—'}
                    </td>
                    <td className="px-4 py-3.5 text-ink-2">
                      {formatDhakaDate(s.planned_ship_date)}
                    </td>
                    <td className="px-4 py-3.5">
                      <ShipmentStatusChip status={s.status} />
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-ink-2">
                      {s.docs_confirmed}/{s.docs_total} confirmed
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
                className="block rounded-xl bg-surface-1 border border-line p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-emerald-400">{s.reference}</span>
                  <ShipmentStatusChip status={s.status} />
                </div>
                <div className="text-sm text-ink-2">{s.buyer_name || 'No buyer set'}</div>
                <div className="flex items-center justify-between text-xs text-ink-3">
                  <span>Ship: {formatDhakaDate(s.planned_ship_date)}</span>
                  <span className="font-mono">
                    {s.docs_confirmed}/{s.docs_total} confirmed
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
