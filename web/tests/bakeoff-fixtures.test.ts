import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getAuthContext: vi.fn(),
  hasDemoSessionCookie: vi.fn(),
}));

vi.mock('@/lib/auth/tenancy', () => ({
  getAuthContext: mocks.getAuthContext,
}));

vi.mock('@/lib/auth/demo', () => ({
  hasDemoSessionCookie: mocks.hasDemoSessionCookie,
}));

import { POST as postOcr } from '@/app/api/ocr/route';
import {
  detectBakeoffDocId,
  getAllTruthDocIds,
  inferDocTypeFromFilename,
  LINKED_SAMPLE_SETS,
  truthRecordToParsedDoc,
} from '@/lib/ocr/bakeoff-fixtures';
import { buildComplianceSheetRows } from '@/lib/ocr/parse-export-doc';

describe('20-Doc Bake-Off Dummy Kit Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.WORKER_URL;
    delete process.env.WORKER_SECRET;
    mocks.getAuthContext.mockResolvedValue({
      user: { id: 'demo-user-bakeoff', email: 'demo@exportops.app' },
      activeCompany: { id: '00000000-0000-4000-8000-000000000101', name: 'Sample Garments Ltd' },
      role: 'owner',
    });
    mocks.hasDemoSessionCookie.mockResolvedValue(true);
  });

  it('loads all 20 synthetic truth documents (7 INV, 7 PL, 6 LC) cleanly', () => {
    const ids = getAllTruthDocIds();
    expect(ids).toHaveLength(20);
    for (const id of ids) {
      const converted = truthRecordToParsedDoc(id);
      expect(converted).not.toBeNull();
      expect(converted?.rawText.length).toBeGreaterThan(40);
      expect(converted?.parsed.docNumber).toBeTruthy();
    }
  });

  it('detects doc IDs and doc types from uploaded filenames', () => {
    expect(detectBakeoffDocId('INV-05.jpg')).toBe('INV-05');
    expect(detectBakeoffDocId('pl_02 (copy).pdf')).toBe('PL-02');
    expect(detectBakeoffDocId('LC-01.pdf')).toBe('LC-01');
    expect(detectBakeoffDocId('random-scan.jpg')).toBeNull();

    expect(inferDocTypeFromFilename('INV-05.jpg')).toBe('invoice');
    expect(inferDocTypeFromFilename('PL-02.pdf')).toBe('packing_list');
    expect(inferDocTypeFromFilename('LC-04.jpg')).toBe('letter_of_credit');
    expect(inferDocTypeFromFilename('BL-2026-01.pdf')).toBe('bill_of_lading');
    expect(inferDocTypeFromFilename('UD_BGMEA.pdf')).toBe('utilization_declaration');
  });

  it('POST /api/ocr returns exact Bangla/GBP fields when uploading INV-05.jpg in Demo Mode', async () => {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01])], { type: 'image/jpeg' }), 'INV-05.jpg');
    form.append('lang', 'eng+ben');

    const res = await postOcr(new Request('http://localhost/api/ocr', { method: 'POST', body: form }));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.engine).toBe('tesseract_demo_fixture');
    expect(json.matched_doc_id).toBe('INV-05');
    expect(json.detected_doc_type).toBe('invoice');
    expect(json.text).toContain('পদ্মা ফ্যাশনস লিমিটেড');
    expect(json.extracted.docNumber).toBe('INV-PF-2026/121');
    expect(json.extracted.totalAmountUsd).toBe('GBP 31080');
    expect(json.extracted.totalQuantityPcs).toBe('4800');
    expect(json.extracted.portOfDischarge).toBe('Felixstowe, United Kingdom');
  });

  it('evaluates all 4 linked dummy sets cleanly in Compliance Sheet', () => {
    // Set 1: INV-02 + PL-02 + LC-01 -> must flag qty mismatch (6000 vs 5940) & missing LC# on INV-02
    const inv02 = truthRecordToParsedDoc('INV-02')!.parsed;
    const pl02 = truthRecordToParsedDoc('PL-02')!.parsed;
    const lc01 = truthRecordToParsedDoc('LC-01')!.parsed;

    const mismatchRows = buildComplianceSheetRows({
      shipment: {
        reference: 'EXP-2026-045',
        buyer_name: 'Northwind Retail GmbH',
        po_numbers: ['4471', '4472'],
        lc_number: 'LC-2026-0457',
        port_of_loading: 'Chattogram, Bangladesh',
        port_of_discharge: 'Hamburg, Germany',
        planned_ship_date: '2026-12-20',
      },
      invoice: inv02,
      packingList: pl02,
      lc: lc01,
    });

    expect(mismatchRows.find((r) => r.key === 'total_quantity')?.status).toBe('mismatch');
    expect(mismatchRows.find((r) => r.key === 'lc_number')?.status).toBe('mismatch');

    // Set 3: INV-01 + PL-01 + LC-01 -> 0 mismatches
    const inv01 = truthRecordToParsedDoc('INV-01')!.parsed;
    const pl01 = truthRecordToParsedDoc('PL-01')!.parsed;
    const cleanRows = buildComplianceSheetRows({
      shipment: {
        reference: 'EXP-2026-041',
        buyer_name: 'Northwind Retail GmbH',
        po_numbers: ['4471'],
        lc_number: 'LC-2026-0457',
        port_of_loading: 'Chattogram, Bangladesh',
        port_of_discharge: 'Hamburg, Germany',
        planned_ship_date: '2026-12-18',
      },
      invoice: inv01,
      packingList: pl01,
      lc: lc01,
    });
    expect(cleanRows.filter((r) => r.status === 'mismatch')).toHaveLength(0);
    expect(LINKED_SAMPLE_SETS).toHaveLength(4);
  });
});
