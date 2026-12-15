import { describe, expect, it } from 'vitest';
import { hasBengali, humanizeFindingField } from '@/lib/discrepancies/labels';

describe('humanizeFindingField', () => {
  it('maps document prefixes and underscores to plain words', () => {
    expect(humanizeFindingField('invoice.total_amount (cumulative)')).toBe('Invoice · total amount (cumulative)');
    expect(humanizeFindingField('packing_list.total_quantity')).toBe('Packing list · total quantity');
    expect(humanizeFindingField('lc.lc_number')).toBe('LC · LC number');
    expect(humanizeFindingField('invoice.po_numbers')).toBe('Invoice · PO numbers');
  });
  it('handles unknown prefixes and empty values', () => {
    expect(humanizeFindingField('planned_ship_date')).toBe('Planned ship date');
    expect(humanizeFindingField(null, 'Document A')).toBe('Document A');
  });
});

describe('hasBengali', () => {
  it('detects Bengali script only', () => {
    expect(hasBengali('নর্থউইন্ড রিটেইল')).toBe(true);
    expect(hasBengali('Northwind Retail')).toBe(false);
    expect(hasBengali(null)).toBe(false);
  });
});

describe('humanizeAction', () => {
  it('maps known audit actions and falls back to readable words', async () => {
    const { humanizeAction } = await import('@/lib/audit/labels');
    expect(humanizeAction('lc.updated')).toBe('LC terms updated');
    expect(humanizeAction('sample_data.load')).toBe('Sample data load');
  });
});
