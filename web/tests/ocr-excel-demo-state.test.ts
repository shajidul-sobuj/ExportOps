import { describe, expect, it } from 'vitest';
import {
  buildComplianceSheetRows,
  evaluateSheetRow,
  normalizeBengaliDigits,
  parseExportOcrText,
} from '@/lib/ocr/parse-export-doc';
import { buildExcelWorkbookXml, buildSheetCsv } from '@/lib/ocr/excel-sheet';
import { decodeDemoOverlay, encodeDemoOverlay } from '@/lib/auth/demo-state';

describe('OCR Export Parser, Excel Sheet & Demo State Persistence', () => {
  it('normalizes Bengali numerals and parses bilingual EN + বাংলা OCR text', () => {
    expect(normalizeBengaliDigits('৬,০০০ পিস (২০০ কার্টন)')).toBe('6,000 পিস (200 কার্টন)');

    const ocrText = [
      'রপ্তানিকারক: স্যাম্পল গার্মেন্টস লিমিটেড, ঢাকা',
      'ক্রেতা: Northwind Retail GmbH',
      'চালান নং: INV-2026/088',
      'এলসি নং: LC-2026-0457',
      'PO Numbers: 4471, 4472',
      'Port of Loading: Chattogram -> Port of Discharge: Hamburg',
      'মোট পরিমাণ: ৬,০০০ পিস (২০০ কার্টন)',
      'Gross Weight: 1,840 KG | Net Weight: 1,690 KG | Amount: USD 52,000.00',
      'HS Code: 6109.10, 6110.20',
    ].join('\n');

    const parsed = parseExportOcrText(ocrText, 'invoice', 'inv.png');
    expect(parsed.exporterName).toContain('স্যাম্পল গার্মেন্টস লিমিটেড');
    expect(parsed.buyerName).toBe('Northwind Retail GmbH');
    expect(parsed.docNumber).toBe('INV-2026/088');
    expect(parsed.lcNumber).toBe('LC-2026-0457');
    expect(parsed.poNumbers).toEqual(['4471', '4472']);
    expect(parsed.portOfLoading).toBe('Chattogram');
    expect(parsed.portOfDischarge).toBe('Hamburg');
    expect(parsed.totalQuantityPcs).toBe('6000');
    expect(parsed.totalCartons).toBe('200');
    expect(parsed.grossWeightKg).toBe('1840');
    expect(parsed.netWeightKg).toBe('1690');
    expect(parsed.totalAmountUsd).toBe('52000.00');
    expect(parsed.hsCodes).toEqual(['6109.10', '6110.20']);
  });

  it('flags quantity mismatches and matches consistent fields in Compliance Sheet', () => {
    const rows = buildComplianceSheetRows({
      shipment: {
        reference: 'EXP-2026-088',
        buyer_name: 'Northwind Retail GmbH',
        po_numbers: ['4471'],
        lc_number: 'LC-2026-0457',
        port_of_loading: 'Chattogram',
        port_of_discharge: 'Hamburg',
        planned_ship_date: '2026-12-20',
      },
      invoice: {
        docNumber: 'INV-2026/088',
        lcNumber: 'LC-2026-0457',
        totalQuantityPcs: '6000',
        totalAmountUsd: '52000',
      },
      packingList: {
        docNumber: 'PL-2026/088',
        totalQuantityPcs: '5940',
      },
      lc: {
        lcNumber: 'LC-2026-0457',
        totalAmountUsd: '120000',
      },
    });

    const qtyRow = rows.find((r) => r.key === 'total_quantity');
    const amountRow = rows.find((r) => r.key === 'total_amount');
    expect(qtyRow?.status).toBe('mismatch');
    expect(amountRow?.status).toBe('match');

    // Fixing cell inline switches status to match
    const fixed = evaluateSheetRow({
      key: 'total_quantity',
      label: 'Total Quantity (PCS)',
      labelBn: 'মোট পরিমাণ (পিস)',
      invoice: '6000',
      packingList: '6000',
      lc: '',
      blOrUd: '',
    });
    expect(fixed.status).toBe('match');

    // Port comparison ignores UN/LOCODE suffix vs country suffix
    const portRow = evaluateSheetRow({
      key: 'port_of_loading',
      label: 'Port of Loading (POL)',
      labelBn: 'লোডিং পোর্ট',
      invoice: 'Chattogram (BDCGP)',
      packingList: 'Chattogram, Bangladesh',
      lc: '',
      blOrUd: '',
    });
    expect(portRow.status).toBe('match');

    // PO parser must not match "po" inside "Exporter:"
    const noPoDoc = parseExportOcrText('Exporter: Sample Garments Ltd\nTotal Quantity: 500 PCS', 'invoice');
    expect(noPoDoc.poNumbers).toEqual([]);
  });

  it('builds UTF-8 Excel XML workbook and BOM CSV with formula sanitization', () => {
    const rows = buildComplianceSheetRows({
      shipment: {
        reference: 'EXP-2026-088',
        buyer_name: '=CMD() Northwind',
        po_numbers: ['4471'],
        port_of_loading: 'Chattogram',
        port_of_discharge: 'Hamburg',
        planned_ship_date: '2026-12-20',
      },
      invoice: { exporterName: 'স্যাম্পল গার্মেন্টস লিমিটেড', totalQuantityPcs: '6000' },
      packingList: { totalQuantityPcs: '6000' },
    });

    const xml = buildExcelWorkbookXml({
      shipmentRef: 'EXP-2026-088',
      buyerName: 'Northwind Retail GmbH',
      generatedAt: '2026-12-09 18:40 UTC',
      rows,
      tasks: [{ title: 'Invoice OCR Checked', done: true, dueLabel: 'Done' }],
    });

    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain('স্যাম্পল গার্মেন্টস লিমিটেড');
    expect(xml).toContain('Shipment Scheduler');
    expect(xml).toContain("&apos;=CMD() Northwind");

    const csv = buildSheetCsv(rows);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain("'=CMD() Northwind");
  });

  it('round-trips demo overlay state safely within cookie size budget', () => {
    const encoded = encodeDemoOverlay({
      shipments: [
        {
          id: '11111111-1111-4111-8111-111111111199',
          reference: 'EXP-2026-099',
          buyer_name: 'Northwind Retail GmbH',
          po_numbers: ['4499'],
          lc_id: null,
          status: 'in_progress',
          port_of_loading: 'Chattogram',
          port_of_discharge: 'Hamburg',
          planned_ship_date: '2026-12-28',
          notes: 'Scanned via OCR',
          manual_checklist: { 'Commercial Invoice': true },
          created_at: '2026-12-09T18:00:00.000Z',
        },
      ],
      documents: [],
    });

    expect(encoded.length).toBeLessThan(3500);
    const decoded = decodeDemoOverlay(encoded);
    expect(decoded?.shipments).toHaveLength(1);
    expect(decoded?.shipments[0]?.reference).toBe('EXP-2026-099');
  });

  it('round-trips changed finding statuses and drops invalid ones', () => {
    const encoded = encodeDemoOverlay({
      shipments: [],
      documents: [],
      findings: { 'f-1': 'resolved', 'f-2': 'acknowledged' },
    });
    const tampered = Buffer.from(
      JSON.stringify({ shipments: [], documents: [], findings: { 'f-1': 'resolved', 'f-3': 'deleted' } }),
      'utf8'
    ).toString('base64url');
    expect(decodeDemoOverlay(encoded)?.findings).toEqual({ 'f-1': 'resolved', 'f-2': 'acknowledged' });
    expect(decodeDemoOverlay(tampered)?.findings).toEqual({ 'f-1': 'resolved' });
  });
});
