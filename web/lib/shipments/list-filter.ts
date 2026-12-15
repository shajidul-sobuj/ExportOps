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
  missing_docs?: string[];
  created_at?: string | null;
}

export type ShipmentFilter = 'all' | 'errors' | 'missing' | ShipmentStatus;
export type SortKey = 'ship_date' | 'reference' | 'findings' | 'created';
export const SHIPMENT_FILTERS: { id: ShipmentFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'errors', label: 'Has errors' },
  { id: 'missing', label: 'Missing documents' },
  { id: 'draft', label: 'Draft' },
  { id: 'in_progress', label: 'In progress' },
  { id: 'ready_to_ship', label: 'Ready to ship' },
  { id: 'shipped', label: 'Shipped' },
  { id: 'closed', label: 'Closed' },
];

export function matchesShipmentFilter(s: ShipmentListRow, f: ShipmentFilter): boolean {
  if (f === 'all') return true;
  if (f === 'errors') return s.open_errors > 0;
  if (f === 'missing') return (s.missing_docs?.length ?? 0) > 0 && s.status !== 'shipped' && s.status !== 'closed';
  return s.status === f;
}

/** Pure filter + search + date range + sort, exported for unit tests. */
export function filterAndSortShipments(
  rows: ShipmentListRow[],
  opts: { query: string; filter: ShipmentFilter; from?: string; to?: string; sort: SortKey; dir: 'asc' | 'desc' }
): ShipmentListRow[] {
  const q = opts.query.trim().toLowerCase();
  const out = rows.filter((s) => {
    if (!matchesShipmentFilter(s, opts.filter)) return false;
    if (opts.from && (!s.planned_ship_date || s.planned_ship_date < opts.from)) return false;
    if (opts.to && (!s.planned_ship_date || s.planned_ship_date > opts.to)) return false;
    if (!q) return true;
    return (
      s.reference.toLowerCase().includes(q) ||
      (s.buyer_name ?? '').toLowerCase().includes(q) ||
      (s.lc_number ?? '').toLowerCase().includes(q) ||
      s.po_numbers.some((po) => po.toLowerCase().includes(q))
    );
  });
  const sign = opts.dir === 'asc' ? 1 : -1;
  out.sort((a, b) => {
    switch (opts.sort) {
      case 'reference':
        return sign * a.reference.localeCompare(b.reference);
      case 'findings':
        return sign * (a.open_errors * 1000 + a.open_warnings - (b.open_errors * 1000 + b.open_warnings));
      case 'created':
        return sign * String(a.created_at ?? '').localeCompare(String(b.created_at ?? ''));
      case 'ship_date':
      default: {
        // Undated shipments always sink to the bottom.
        if (!a.planned_ship_date && !b.planned_ship_date) return 0;
        if (!a.planned_ship_date) return 1;
        if (!b.planned_ship_date) return -1;
        return sign * a.planned_ship_date.localeCompare(b.planned_ship_date);
      }
    }
  });
  return out;
}

