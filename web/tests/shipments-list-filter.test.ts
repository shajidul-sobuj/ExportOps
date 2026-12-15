import { describe, expect, it } from 'vitest';
import { filterAndSortShipments, matchesShipmentFilter, type ShipmentListRow } from '@/lib/shipments/list-filter';

function row(p: Partial<ShipmentListRow>): ShipmentListRow {
  return {
    id: p.reference ?? 'x',
    reference: 'X',
    buyer_name: null,
    po_numbers: [],
    status: 'in_progress',
    port_of_loading: null,
    port_of_discharge: null,
    planned_ship_date: null,
    lc_number: null,
    docs_confirmed: 0,
    docs_total: 0,
    open_errors: 0,
    open_warnings: 0,
    missing_docs: [],
    ...p,
  };
}

const rows = [
  row({ reference: 'SHIP-B', buyer_name: 'Northwind Retail', planned_ship_date: '2026-12-29', po_numbers: ['4471'] }),
  row({ reference: 'SHIP-A', planned_ship_date: '2026-12-20', open_errors: 2, missing_docs: ['Packing list'] }),
  row({ reference: 'SHIP-C', status: 'shipped', missing_docs: ['Invoice'] }),
  row({ reference: 'SHIP-D', status: 'ready_to_ship', planned_ship_date: '2027-01-05', lc_number: 'LC-2026-0457' }),
];
const base = { query: '', filter: 'all' as const, sort: 'ship_date' as const, dir: 'asc' as const };

describe('shipment list filtering', () => {
  it('sorts by ship date ascending with undated shipments last', () => {
    expect(filterAndSortShipments(rows, base).map((r) => r.reference)).toEqual(['SHIP-A', 'SHIP-B', 'SHIP-D', 'SHIP-C']);
  });
  it('filters errors, missing documents (active only) and status', () => {
    expect(filterAndSortShipments(rows, { ...base, filter: 'errors' }).map((r) => r.reference)).toEqual(['SHIP-A']);
    expect(filterAndSortShipments(rows, { ...base, filter: 'missing' }).map((r) => r.reference)).toEqual(['SHIP-A']);
    expect(matchesShipmentFilter(rows[3], 'ready_to_ship')).toBe(true);
  });
  it('searches reference, buyer, LC and PO numbers case-insensitively', () => {
    expect(filterAndSortShipments(rows, { ...base, query: 'northwind' }).map((r) => r.reference)).toEqual(['SHIP-B']);
    expect(filterAndSortShipments(rows, { ...base, query: '4471' }).map((r) => r.reference)).toEqual(['SHIP-B']);
    expect(filterAndSortShipments(rows, { ...base, query: 'lc-2026' }).map((r) => r.reference)).toEqual(['SHIP-D']);
  });
  it('applies the planned date range and excludes undated rows', () => {
    expect(filterAndSortShipments(rows, { ...base, from: '2026-12-21', to: '2026-12-31' }).map((r) => r.reference)).toEqual(['SHIP-B']);
  });
  it('sorts findings descending', () => {
    expect(filterAndSortShipments(rows, { ...base, sort: 'findings', dir: 'desc' })[0].reference).toBe('SHIP-A');
  });
});
