import type { DocType } from '@/lib/documents/constants';

export interface ParsedExportDocFields {
  docType: DocType;
  filename?: string;
  rawText: string;
  docNumber: string;
  lcNumber: string;
  exporterName: string;
  buyerName: string;
  poNumbers: string[];
  portOfLoading: string;
  portOfDischarge: string;
  shipDate: string;
  totalQuantityPcs: string;
  totalCartons: string;
  grossWeightKg: string;
  netWeightKg: string;
  totalAmountUsd: string;
  hsCodes: string[];
}

export type SheetRowStatus = 'match' | 'mismatch' | 'missing' | 'info';

export interface ComplianceSheetRow {
  key: string;
  label: string;
  labelBn: string;
  invoice: string;
  packingList: string;
  lc: string;
  blOrUd: string;
  status: SheetRowStatus;
  note: string;
}

const BENGALI_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function normalizeBengaliDigits(input: string): string {
  return input.replace(/[০-৯]/g, (d) => BENGALI_DIGITS[d] ?? d);
}

function matchFirst(text: string, patterns: RegExp[]): string {
  for (const re of patterns) {
    const m = text.match(re);
    if (m && m[1]) {
      return m[1].trim().replace(/[|]+$/, '').trim();
    }
  }
  return '';
}

function normalizeNumeric(raw: string): number | null {
  const cleaned = normalizeBengaliDigits(raw).replace(/[^0-9.]/g, '');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

/**
 * Deterministically parses structured Bangladesh RMG export fields from UTF-8 OCR text
 * (supporting both English and Bengali labels/digits).
 */
export function parseExportOcrText(
  rawText: string,
  docType: DocType = 'invoice',
  filename?: string
): ParsedExportDocFields {
  const text = rawText.replace(/\r/g, '');
  const normText = normalizeBengaliDigits(text);

  const docNumber = matchFirst(normText, [
    /(?:commercial\s+invoice|invoice\s*(?:no\.?|number|#)|চালান\s*(?:নং|নম্বর))\s*[:\-]?\s*([A-Z0-9][A-Z0-9/\-_.]{2,28})/i,
    /(?:packing\s+list\s*(?:no\.?|#)|প্যাকিং\s+লিস্ট\s*নং)\s*[:\-]?\s*([A-Z0-9][A-Z0-9/\-_.]{2,28})/i,
    /(?:b\/l|bill\s+of\s+lading|ud)\s*(?:no\.?|number|#)\s*[:\-]?\s*([A-Z0-9][A-Z0-9/\-_.]{2,28})/i,
  ]);

  const lcNumber = matchFirst(normText, [
    /(?:l\/?c\s*(?:no\.?|number|#)?|এলসি\s*(?:নং|নম্বর))\s*[:\-]?\s*([A-Z0-9][A-Z0-9/\-_.]{3,32})/i,
  ]);

  const exporterName = matchFirst(text, [
    /(?:exporter|seller|beneficiary|shipper|রপ্তানিকারক)\s*[:\-]\s*([^\n|]{2,110})/i,
  ]);

  const buyerName = matchFirst(text, [
    /(?:buyer|applicant|consignee|importer|ক্রেতা)\s*[:\-]\s*([^\n|]{2,110})/i,
  ]);

  const poRaw = matchFirst(normText, [
    /(?:\bpo[ \t]*(?:no\.?|numbers?|#)?|\bpurchase[ \t]+order)[ \t]*[:\-][ \t]*([A-Z0-9, \t\-/]{2,60})/i,
  ]);
  const poNumbers = poRaw
    ? Array.from(
        new Set(
          poRaw
            .split(/[,;/\s]+/)
            .map((s) => s.trim())
            .filter((s) => s.length >= 2 && s.length <= 24)
        )
      )
    : [];

  let portOfLoading = matchFirst(text, [
    /(?:port\s+of\s+loading|pol|loading\s+port)\s*[:\-]\s*([^\n|>\-]{2,60})/i,
  ]);
  let portOfDischarge = matchFirst(text, [
    /(?:port\s+of\s+discharge|pod|destination\s+port|discharge\s+port)\s*[:\-]\s*([^\n|]{2,60})/i,
  ]);

  if (!portOfLoading || !portOfDischarge) {
    const routeArrow = text.match(
      /([A-Za-z][A-Za-z\s,()]{2,35})\s*(?:->|→)\s*([A-Za-z][A-Za-z\s,()]{2,35})/
    );
    if (routeArrow) {
      if (!portOfLoading) portOfLoading = routeArrow[1].replace(/^.*:\s*/, '').trim();
      if (!portOfDischarge) portOfDischarge = routeArrow[2].replace(/^.*:\s*/, '').trim();
    }
  }

  const shipDate = matchFirst(normText, [
    /(?:ship(?:ment|ped)?\s*date|on\s*board\s*date|etd)\s*[:\-]?\s*(\d{4}-\d{2}-\d{2})/i,
    /\b(20\d{2}-\d{2}-\d{2})\b/,
  ]);

  const qtyMatch =
    matchFirst(normText, [
      /(?:total\s+quantity|quantity|মোট\s+পরিমাণ)\s*[:\-]?\s*([0-9][0-9,]*(?:\.[0-9]+)?)\s*(?:pcs|pieces|পিস)?/i,
    ]) ||
    matchFirst(normText, [/\b([0-9][0-9,]{2,})\s*(?:pcs\b|pieces\b|পিস)/i]);

  const cartonMatch =
    matchFirst(normText, [
      /(?:total\s+cartons|cartons|ctns)\s*[:\-]?\s*([0-9][0-9,]*)/i,
    ]) ||
    matchFirst(normText, [/\b([0-9][0-9,]*)\s*(?:cartons\b|ctns\b|কার্টন)/i]);

  const grossWeightKg = matchFirst(normText, [
    /(?:gross\s*(?:weight|wt\.?))\s*[:\-]?\s*([0-9][0-9,]*(?:\.[0-9]+)?)\s*(?:kg|kgs)?/i,
  ]);

  const netWeightKg = matchFirst(normText, [
    /(?:net\s*(?:weight|wt\.?))\s*[:\-]?\s*([0-9][0-9,]*(?:\.[0-9]+)?)\s*(?:kg|kgs)?/i,
  ]);

  const totalAmountUsd = matchFirst(normText, [
    /(?:total\s+amount|amount|value|fob\s+value)\s*[:\-]?\s*(?:usd|\$)?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i,
    /(?:USD|\$)\s*([0-9][0-9,]*(?:\.[0-9]{2}))/,
  ]);

  const hsMatches = Array.from(normText.matchAll(/\b(6[12]\d{2}(?:\.\d{2,4})?)\b/g)).map(
    (m) => m[1]
  );
  const hsCodes = Array.from(new Set(hsMatches));

  return {
    docType,
    filename,
    rawText: text,
    docNumber,
    lcNumber,
    exporterName,
    buyerName,
    poNumbers,
    portOfLoading,
    portOfDischarge,
    shipDate,
    totalQuantityPcs: qtyMatch ? qtyMatch.replace(/,/g, '') : '',
    totalCartons: cartonMatch ? cartonMatch.replace(/,/g, '') : '',
    grossWeightKg: grossWeightKg ? grossWeightKg.replace(/,/g, '') : '',
    netWeightKg: netWeightKg ? netWeightKg.replace(/,/g, '') : '',
    totalAmountUsd: totalAmountUsd ? totalAmountUsd.replace(/,/g, '') : '',
    hsCodes,
  };
}

/**
 * Evaluates a single spreadsheet row across Invoice, Packing List, LC, and B/L columns.
 */
export function evaluateSheetRow(row: Omit<ComplianceSheetRow, 'status' | 'note'>): ComplianceSheetRow {
  const vals = [row.invoice, row.packingList, row.lc, row.blOrUd]
    .map((v) => v.trim())
    .filter(Boolean);

  if (vals.length === 0) {
    const optionalKeys = new Set(['net_weight_kg', 'hs_codes', 'total_cartons']);
    return {
      ...row,
      status: optionalKeys.has(row.key) ? 'info' : 'missing',
      note: optionalKeys.has(row.key) ? 'Optional / not scanned yet' : 'Pending OCR scan',
    };
  }

  // Numeric comparison keys
  if (
    row.key === 'total_quantity' ||
    row.key === 'total_amount' ||
    row.key === 'gross_weight_kg' ||
    row.key === 'total_cartons'
  ) {
    const nums = vals
      .map((v) => normalizeNumeric(v))
      .filter((n): n is number => n !== null);
    if (nums.length >= 2) {
      const first = nums[0];
      const allEqual = nums.every((n) => Math.abs(n - first) < 0.01);
      if (row.key === 'total_amount' && row.lc.trim() && row.invoice.trim()) {
        const invCur = row.invoice.match(/\b(USD|EUR|GBP|BDT)\b/i)?.[1]?.toUpperCase();
        const lcCur = row.lc.match(/\b(USD|EUR|GBP|BDT)\b/i)?.[1]?.toUpperCase();
        if (invCur && lcCur && invCur !== lcCur) {
          return { ...row, status: 'mismatch', note: `R02: Currency mismatch (${invCur} vs ${lcCur})` };
        }
        const invAmt = normalizeNumeric(row.invoice);
        const lcAmt = normalizeNumeric(row.lc);
        if (invAmt !== null && lcAmt !== null) {
          if (invAmt <= lcAmt * 1.05) {
            return { ...row, status: 'match', note: 'Within LC ceiling (+5% tol)' };
          }
          return { ...row, status: 'mismatch', note: 'R03: Invoice exceeds LC limit!' };
        }
      }
      return allEqual
        ? { ...row, status: 'match', note: 'Exact match across docs' }
        : { ...row, status: 'mismatch', note: 'R13/R14: Quantity/weight mismatch — review' };
    }
    return { ...row, status: 'info', note: '1 document scanned — add cross-check doc' };
  }

  // Text comparison keys (ports, LC number, buyer, exporter)
  if (
    row.key === 'lc_number' ||
    row.key === 'port_of_loading' ||
    row.key === 'port_of_discharge' ||
    row.key === 'buyer_name' ||
    row.key === 'exporter_name'
  ) {
    if (row.key === 'lc_number' && row.lc.trim() && !row.invoice.trim()) {
      return { ...row, status: 'mismatch', note: 'R09: LC number missing on Invoice' };
    }
    if (vals.length >= 2) {
      const normalized = vals.map((v) => v.toLowerCase().replace(/[^a-z0-9\u0980-\u09ff]+/g, ' ').trim());
      const base = normalized[0];
      const basePrimaryToken = base.split(' ')[0] ?? base;
      const isPortKey = row.key === 'port_of_loading' || row.key === 'port_of_discharge';
      const consistent = normalized.every((n) => {
        if (n === base || n.includes(base) || base.includes(n)) return true;
        if (isPortKey && basePrimaryToken.length >= 3) {
          const token = n.split(' ')[0] ?? n;
          return token === basePrimaryToken;
        }
        return false;
      });
      return consistent
        ? { ...row, status: 'match', note: 'Consistent across docs' }
        : { ...row, status: 'mismatch', note: 'Mismatch between documents' };
    }
    return { ...row, status: 'info', note: 'Recorded from 1 source' };
  }

  return { ...row, status: vals.length >= 2 ? 'match' : 'info', note: vals.length >= 2 ? 'Verified' : 'Recorded' };
}

export function buildComplianceSheetRows(params: {
  shipment: {
    reference: string;
    buyer_name: string | null;
    po_numbers: string[];
    lc_number?: string | null;
    port_of_loading: string | null;
    port_of_discharge: string | null;
    planned_ship_date: string | null;
  };
  invoice?: Partial<ParsedExportDocFields> | null;
  packingList?: Partial<ParsedExportDocFields> | null;
  lc?: Partial<ParsedExportDocFields> | null;
  blOrUd?: Partial<ParsedExportDocFields> | null;
}): ComplianceSheetRow[] {
  const { shipment, invoice, packingList, lc, blOrUd } = params;

  const rawRows: Array<Omit<ComplianceSheetRow, 'status' | 'note'>> = [
    {
      key: 'doc_number',
      label: 'Document / Ref Number',
      labelBn: 'ডকুমেন্ট / রেফারেন্স নং',
      invoice: invoice?.docNumber || '',
      packingList: packingList?.docNumber || '',
      lc: lc?.lcNumber || shipment.lc_number || '',
      blOrUd: blOrUd?.docNumber || '',
    },
    {
      key: 'lc_number',
      label: 'Letter of Credit (L/C No.)',
      labelBn: 'এলসি নম্বর',
      invoice: invoice?.lcNumber || '',
      packingList: packingList?.lcNumber || '',
      lc: lc?.lcNumber || shipment.lc_number || '',
      blOrUd: blOrUd?.lcNumber || '',
    },
    {
      key: 'exporter_name',
      label: 'Exporter / Beneficiary',
      labelBn: 'রপ্তানিকারক',
      invoice: invoice?.exporterName || '',
      packingList: packingList?.exporterName || '',
      lc: lc?.exporterName || '',
      blOrUd: blOrUd?.exporterName || '',
    },
    {
      key: 'buyer_name',
      label: 'Buyer / Consignee',
      labelBn: 'ক্রেতা / কনসাইনি',
      invoice: invoice?.buyerName || shipment.buyer_name || '',
      packingList: packingList?.buyerName || '',
      lc: lc?.buyerName || '',
      blOrUd: blOrUd?.buyerName || '',
    },
    {
      key: 'po_numbers',
      label: 'PO Numbers',
      labelBn: 'পিও নম্বর',
      invoice: (invoice?.poNumbers?.length ? invoice.poNumbers : shipment.po_numbers).join(', '),
      packingList: (packingList?.poNumbers ?? []).join(', '),
      lc: (lc?.poNumbers ?? []).join(', '),
      blOrUd: (blOrUd?.poNumbers ?? []).join(', '),
    },
    {
      key: 'port_of_loading',
      label: 'Port of Loading (POL)',
      labelBn: 'লোডিং পোর্ট',
      invoice: invoice?.portOfLoading || shipment.port_of_loading || '',
      packingList: packingList?.portOfLoading || '',
      lc: lc?.portOfLoading || '',
      blOrUd: blOrUd?.portOfLoading || '',
    },
    {
      key: 'port_of_discharge',
      label: 'Port of Discharge (POD)',
      labelBn: 'গন্তব্য পোর্ট',
      invoice: invoice?.portOfDischarge || shipment.port_of_discharge || '',
      packingList: packingList?.portOfDischarge || '',
      lc: lc?.portOfDischarge || '',
      blOrUd: blOrUd?.portOfDischarge || '',
    },
    {
      key: 'ship_date',
      label: 'Planned / On-Board Ship Date',
      labelBn: 'শিপমেন্ট তারিখ',
      invoice: invoice?.shipDate || shipment.planned_ship_date || '',
      packingList: packingList?.shipDate || '',
      lc: lc?.shipDate || '',
      blOrUd: blOrUd?.shipDate || '',
    },
    {
      key: 'total_quantity',
      label: 'Total Quantity (PCS)',
      labelBn: 'মোট পরিমাণ (পিস)',
      invoice: invoice?.totalQuantityPcs || '',
      packingList: packingList?.totalQuantityPcs || '',
      lc: lc?.totalQuantityPcs || '',
      blOrUd: blOrUd?.totalQuantityPcs || '',
    },
    {
      key: 'total_cartons',
      label: 'Total Cartons (CTNS)',
      labelBn: 'মোট কার্টন',
      invoice: invoice?.totalCartons || '',
      packingList: packingList?.totalCartons || '',
      lc: '',
      blOrUd: blOrUd?.totalCartons || '',
    },
    {
      key: 'gross_weight_kg',
      label: 'Gross Weight (KG)',
      labelBn: 'গ্রস ওজন (কেজি)',
      invoice: invoice?.grossWeightKg || '',
      packingList: packingList?.grossWeightKg || '',
      lc: '',
      blOrUd: blOrUd?.grossWeightKg || '',
    },
    {
      key: 'net_weight_kg',
      label: 'Net Weight (KG)',
      labelBn: 'নিট ওজন (কেজি)',
      invoice: invoice?.netWeightKg || '',
      packingList: packingList?.netWeightKg || '',
      lc: '',
      blOrUd: blOrUd?.netWeightKg || '',
    },
    {
      key: 'total_amount',
      label: 'Total Value (Currency)',
      labelBn: 'মোট মূল্য',
      invoice: invoice?.totalAmountUsd || '',
      packingList: '',
      lc: lc?.totalAmountUsd || '',
      blOrUd: '',
    },
    {
      key: 'hs_codes',
      label: 'HS Code(s)',
      labelBn: 'এইচএস কোড',
      invoice: (invoice?.hsCodes ?? []).join(', '),
      packingList: (packingList?.hsCodes ?? []).join(', '),
      lc: (lc?.hsCodes ?? []).join(', '),
      blOrUd: (blOrUd?.hsCodes ?? []).join(', '),
    },
  ];

  return rawRows.map((r) => evaluateSheetRow(r));
}
