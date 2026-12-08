import { describe, expect, it } from 'vitest';
import { buildDiscrepancyDrafts } from '@/lib/discrepancies/draft';
import type { DiscrepancyItem } from '@/components/domain/FindingCard';

const SAMPLE_FINDINGS: DiscrepancyItem[] = [
  {
    id: 'f-1',
    rule_id: 'R05',
    severity: 'error',
    title: 'LC tolerance exceeded',
    detail: 'Total invoiced USD 130,000 exceeds LC max USD 126,000 (+5% tolerance).',
    doc_a: null,
    field_a: 'total_amount',
    value_a: '130000',
    doc_b: null,
    field_b: 'lc_max',
    value_b: '126000',
    status: 'open',
    created_at: '2026-12-08T10:00:00Z',
  },
  {
    id: 'f-2',
    rule_id: 'R09',
    severity: 'warning',
    title: 'Invoice missing LC reference',
    detail: 'Commercial Invoice INV-2026/045 does not quote LC-2026-0457.',
    doc_a: null,
    field_a: 'lc_number',
    value_a: null,
    doc_b: null,
    field_b: 'lc_number',
    value_b: 'LC-2026-0457',
    status: 'open',
    created_at: '2026-12-08T10:00:00Z',
  },
  {
    id: 'f-3',
    rule_id: 'R13',
    severity: 'error',
    title: 'Resolved qty mismatch',
    detail: 'Already fixed',
    doc_a: null,
    field_a: 'qty',
    value_a: '6000',
    doc_b: null,
    field_b: 'qty',
    value_b: '6000',
    status: 'resolved',
    created_at: '2026-12-08T10:00:00Z',
  },
];

describe('LC Amendment & Discrepancy Draft Generator', () => {
  it('builds formal buyer/bank email and WhatsApp drafts containing only open findings', () => {
    const out = buildDiscrepancyDrafts({
      reference: 'SAMPLE-SHIP-002',
      buyerName: 'Northwind Retail GmbH',
      lcNumber: 'LC-2026-0457',
      plannedShipDate: '2026-12-13',
      findings: SAMPLE_FINDINGS,
    });

    expect(out.openCount).toBe(2);
    expect(out.errorCount).toBe(1);
    expect(out.warningCount).toBe(1);
    expect(out.emailSubject).toContain('SAMPLE-SHIP-002');
    expect(out.emailSubject).toContain('LC-2026-0457');
    expect(out.emailBody).toContain('[R05 · ERROR]');
    expect(out.emailBody).toContain('[R09 · WARNING]');
    expect(out.emailBody).not.toContain('Resolved qty mismatch');
    expect(out.whatsappText).toContain('*SAMPLE-SHIP-002*');
    expect(out.whatsappHref).toMatch(/^https:\/\/wa\.me\/\?text=/);
    expect(out.mailtoHref).toMatch(/^mailto:\?subject=/);
  });

  it('produces clean clearance message when zero open findings exist', () => {
    const out = buildDiscrepancyDrafts({
      reference: 'SAMPLE-SHIP-001',
      buyerName: 'Nordic Apparel AB',
      lcNumber: 'LC-2026-0412',
      plannedShipDate: '2026-12-22',
      findings: [SAMPLE_FINDINGS[2]],
    });

    expect(out.openCount).toBe(0);
    expect(out.errorCount).toBe(0);
    expect(out.emailBody).toContain('All 28 pre-shipment compliance checks');
  });
});
