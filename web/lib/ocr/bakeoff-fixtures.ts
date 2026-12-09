import type { DocType } from '@/lib/documents/constants';
import type { ParsedExportDocFields } from '@/lib/ocr/parse-export-doc';
import rawTruthAll from '@/lib/ocr/bakeoff-truth.json';

type TruthMap = Record<string, Record<string, unknown>>;
const TRUTH_ALL = rawTruthAll as unknown as TruthMap;

export interface SampleDocDescriptor {
  docId: string;
  filename: string;
  url: string;
  docType: DocType;
  quality: 'Clean PDF' | 'Scan' | 'Phone photo' | 'Bangla/stamp/handwriting';
  mimeType: string;
}

export interface LinkedSampleSet {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  badgeTone: 'err' | 'ok' | 'bn' | 'info';
  suggestedRef: string;
  suggestedBuyer: string;
  suggestedPol: string;
  suggestedPod: string;
  suggestedShipDate: string;
  docs: SampleDocDescriptor[];
}

export const BAKEOFF_SAMPLE_DOCS: SampleDocDescriptor[] = [
  { docId: 'INV-01', filename: 'INV-01.pdf', url: '/sample-docs/INV-01.pdf', docType: 'invoice', quality: 'Clean PDF', mimeType: 'application/pdf' },
  { docId: 'INV-02', filename: 'INV-02.pdf', url: '/sample-docs/INV-02.pdf', docType: 'invoice', quality: 'Clean PDF', mimeType: 'application/pdf' },
  { docId: 'INV-03', filename: 'INV-03.pdf', url: '/sample-docs/INV-03.pdf', docType: 'invoice', quality: 'Scan', mimeType: 'application/pdf' },
  { docId: 'INV-04', filename: 'INV-04.jpg', url: '/sample-docs/INV-04.jpg', docType: 'invoice', quality: 'Phone photo', mimeType: 'image/jpeg' },
  { docId: 'INV-05', filename: 'INV-05.jpg', url: '/sample-docs/INV-05.jpg', docType: 'invoice', quality: 'Bangla/stamp/handwriting', mimeType: 'image/jpeg' },
  { docId: 'INV-06', filename: 'INV-06.pdf', url: '/sample-docs/INV-06.pdf', docType: 'invoice', quality: 'Bangla/stamp/handwriting', mimeType: 'application/pdf' },
  { docId: 'INV-07', filename: 'INV-07.jpg', url: '/sample-docs/INV-07.jpg', docType: 'invoice', quality: 'Phone photo', mimeType: 'image/jpeg' },
  { docId: 'PL-01', filename: 'PL-01.pdf', url: '/sample-docs/PL-01.pdf', docType: 'packing_list', quality: 'Clean PDF', mimeType: 'application/pdf' },
  { docId: 'PL-02', filename: 'PL-02.pdf', url: '/sample-docs/PL-02.pdf', docType: 'packing_list', quality: 'Clean PDF', mimeType: 'application/pdf' },
  { docId: 'PL-03', filename: 'PL-03.pdf', url: '/sample-docs/PL-03.pdf', docType: 'packing_list', quality: 'Scan', mimeType: 'application/pdf' },
  { docId: 'PL-04', filename: 'PL-04.jpg', url: '/sample-docs/PL-04.jpg', docType: 'packing_list', quality: 'Phone photo', mimeType: 'image/jpeg' },
  { docId: 'PL-05', filename: 'PL-05.jpg', url: '/sample-docs/PL-05.jpg', docType: 'packing_list', quality: 'Bangla/stamp/handwriting', mimeType: 'image/jpeg' },
  { docId: 'PL-06', filename: 'PL-06.pdf', url: '/sample-docs/PL-06.pdf', docType: 'packing_list', quality: 'Bangla/stamp/handwriting', mimeType: 'application/pdf' },
  { docId: 'PL-07', filename: 'PL-07.jpg', url: '/sample-docs/PL-07.jpg', docType: 'packing_list', quality: 'Phone photo', mimeType: 'image/jpeg' },
  { docId: 'LC-01', filename: 'LC-01.pdf', url: '/sample-docs/LC-01.pdf', docType: 'letter_of_credit', quality: 'Clean PDF', mimeType: 'application/pdf' },
  { docId: 'LC-02', filename: 'LC-02.pdf', url: '/sample-docs/LC-02.pdf', docType: 'letter_of_credit', quality: 'Clean PDF', mimeType: 'application/pdf' },
  { docId: 'LC-03', filename: 'LC-03.pdf', url: '/sample-docs/LC-03.pdf', docType: 'letter_of_credit', quality: 'Scan', mimeType: 'application/pdf' },
  { docId: 'LC-04', filename: 'LC-04.jpg', url: '/sample-docs/LC-04.jpg', docType: 'letter_of_credit', quality: 'Phone photo', mimeType: 'image/jpeg' },
  { docId: 'LC-05', filename: 'LC-05.jpg', url: '/sample-docs/LC-05.jpg', docType: 'letter_of_credit', quality: 'Bangla/stamp/handwriting', mimeType: 'image/jpeg' },
  { docId: 'LC-06', filename: 'LC-06.pdf', url: '/sample-docs/LC-06.pdf', docType: 'letter_of_credit', quality: 'Bangla/stamp/handwriting', mimeType: 'application/pdf' },
];

const DOC_BY_ID = new Map(BAKEOFF_SAMPLE_DOCS.map((d) => [d.docId, d]));

function pickDocs(ids: string[]): SampleDocDescriptor[] {
  return ids.map((id) => DOC_BY_ID.get(id)).filter((d): d is SampleDocDescriptor => Boolean(d));
}

export const LINKED_SAMPLE_SETS: LinkedSampleSet[] = [
  {
    id: 'mismatch-demo',
    title: 'Set 1 · Mismatch Demo',
    subtitle: 'INV-02 (6,000 PCS, no LC#) + PL-02 (5,940 PCS) + LC-01',
    badge: 'Catches R09 + R13',
    badgeTone: 'err',
    suggestedRef: 'EXP-2026-045',
    suggestedBuyer: 'Northwind Retail GmbH',
    suggestedPol: 'Chattogram, Bangladesh',
    suggestedPod: 'Hamburg, Germany',
    suggestedShipDate: '2026-12-20',
    docs: pickDocs(['INV-02', 'PL-02', 'LC-01']),
  },
  {
    id: 'bangla-photo',
    title: 'Set 2 · বাংলা Phone Photo',
    subtitle: 'INV-05 + PL-05 (পদ্মা ফ্যাশনস, GBP) + LC-04',
    badge: 'EN + বাংলা Stamp',
    badgeTone: 'bn',
    suggestedRef: 'EXP-PF-2026-121',
    suggestedBuyer: 'Eastgate Retail Ltd',
    suggestedPol: 'Chattogram, Bangladesh',
    suggestedPod: 'Felixstowe, United Kingdom',
    suggestedShipDate: '2026-12-24',
    docs: pickDocs(['INV-05', 'PL-05', 'LC-04']),
  },
  {
    id: 'clean-pass',
    title: 'Set 3 · Clean Green Pass',
    subtitle: 'INV-01 + PL-01 (6,000 PCS) + LC-01 (USD 120k)',
    badge: '100% Match',
    badgeTone: 'ok',
    suggestedRef: 'EXP-2026-041',
    suggestedBuyer: 'Northwind Retail GmbH',
    suggestedPol: 'Chattogram, Bangladesh',
    suggestedPod: 'Hamburg, Germany',
    suggestedShipDate: '2026-12-18',
    docs: pickDocs(['INV-01', 'PL-01', 'LC-01']),
  },
  {
    id: 'eu-scan-eur',
    title: 'Set 4 · EU Scan (EUR)',
    subtitle: 'INV-03 + PL-03 (850 DOZ) + LC-03 (EUR 88,400)',
    badge: 'EUR · Sweden',
    badgeTone: 'info',
    suggestedRef: 'EXP-SE-2026-118',
    suggestedBuyer: 'Lindqvist Fashion AB',
    suggestedPol: 'Chattogram, Bangladesh',
    suggestedPod: 'Gothenburg, Sweden',
    suggestedShipDate: '2026-12-28',
    docs: pickDocs(['INV-03', 'PL-03', 'LC-03']),
  },
];

export function detectBakeoffDocId(filename: string): string | null {
  const match = filename.toUpperCase().match(/(?:^|[^A-Z0-9])(INV|PL|LC)[-_\s]?(0?[1-7])(?:[^0-9]|$)/);
  if (!match) return null;
  const prefix = match[1];
  const num = match[2].padStart(2, '0');
  const candidate = `${prefix}-${num}`;
  return candidate in TRUTH_ALL ? candidate : null;
}

export function inferDocTypeFromFilename(filename: string): DocType | null {
  const upper = filename.toUpperCase();
  if (/(?:^|[^A-Z0-9])INV(?:[^A-Z]|$)|INVOICE/.test(upper)) return 'invoice';
  if (/(?:^|[^A-Z0-9])PL(?:[^A-Z]|$)|PACKING/.test(upper)) return 'packing_list';
  if (/(?:^|[^A-Z0-9])LC(?:[^A-Z]|$)|CREDIT|MT700/.test(upper)) return 'letter_of_credit';
  if (/(?:^|[^A-Z0-9])B[-_]?L(?:[^A-Z]|$)|LADING|WAYBILL/.test(upper)) return 'bill_of_lading';
  if (/(?:^|[^A-Z0-9])UD(?:[^A-Z]|$)|UTILIZATION/.test(upper)) return 'utilization_declaration';
  return null;
}

function asStr(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val).trim();
}

export function truthRecordToParsedDoc(
  docId: string,
  filename?: string
): { docType: DocType; parsed: ParsedExportDocFields; rawText: string } | null {
  const rec = TRUTH_ALL[docId];
  if (!rec) return null;

  const docType: DocType = docId.startsWith('INV-')
    ? 'invoice'
    : docId.startsWith('PL-')
      ? 'packing_list'
      : 'letter_of_credit';

  const poNumbers = Array.isArray(rec.po_numbers)
    ? rec.po_numbers.map((p) => String(p).trim()).filter(Boolean)
    : [];

  const lineItems = Array.isArray(rec.line_items)
    ? (rec.line_items as Array<Record<string, unknown>>)
    : [];
  const hsCodes = Array.from(
    new Set(lineItems.map((li) => asStr(li.hs_code)).filter(Boolean))
  );

  const currency = asStr(rec.currency);
  const amountNum = asStr(rec.total_amount) || asStr(rec.amount);
  const formattedAmount = amountNum ? (currency ? `${currency} ${amountNum}` : amountNum) : '';

  const docNumber =
    asStr(rec.invoice_number) || asStr(rec.packing_list_number) || asStr(rec.lc_number);
  const lcNumber = asStr(rec.lc_number);
  const exporterName =
    asStr(rec.seller_name) || asStr(rec.exporter_name) || asStr(rec.beneficiary_name);
  const buyerName =
    asStr(rec.buyer_name) || asStr(rec.consignee_name) || asStr(rec.applicant_name);
  const portOfLoading = asStr(rec.port_of_loading);
  const portOfDischarge = asStr(rec.port_of_discharge);
  const shipDate =
    asStr(rec.latest_shipment_date) || asStr(rec.invoice_date) || asStr(rec.packing_list_date);
  const totalQuantityPcs = asStr(rec.total_quantity);
  const quantityUnit = asStr(rec.quantity_unit) || 'PCS';
  const totalCartons = asStr(rec.total_cartons);
  const grossWeightKg = asStr(rec.gross_weight_kg);
  const netWeightKg = asStr(rec.net_weight_kg);

  const lines: string[] = [];
  if (docType === 'invoice') {
    lines.push(`COMMERCIAL INVOICE (${docId}${filename ? ` · ${filename}` : ''})`);
    lines.push(`Invoice No: ${docNumber} | Date: ${asStr(rec.invoice_date)}`);
    lines.push(`Exporter: ${exporterName}`);
    lines.push(`Buyer: ${buyerName}`);
    lines.push(`L/C No: ${lcNumber || 'NOT QUOTED ON INVOICE'}`);
    if (poNumbers.length) lines.push(`PO Numbers: ${poNumbers.join(', ')}`);
    lines.push(`Port of Loading: ${portOfLoading} -> Port of Discharge: ${portOfDischarge}`);
    lines.push(`Incoterm: ${asStr(rec.incoterm)} | Payment: ${asStr(rec.payment_terms)}`);
    lines.push(`Total Quantity: ${totalQuantityPcs} ${quantityUnit} | Total Amount: ${formattedAmount}`);
    if (hsCodes.length) lines.push(`HS Codes: ${hsCodes.join(', ')}`);
  } else if (docType === 'packing_list') {
    lines.push(`PACKING LIST (${docId}${filename ? ` · ${filename}` : ''})`);
    lines.push(`Packing List No: ${asStr(rec.packing_list_number)} | Invoice No: ${asStr(rec.invoice_number)}`);
    lines.push(`Exporter: ${exporterName}`);
    lines.push(`Consignee: ${buyerName}`);
    if (poNumbers.length) lines.push(`PO Numbers: ${poNumbers.join(', ')}`);
    lines.push(
      `Total Cartons: ${totalCartons} CTNS | Total Quantity: ${totalQuantityPcs} ${quantityUnit}`
    );
    lines.push(
      `Gross Weight: ${grossWeightKg} KG | Net Weight: ${netWeightKg} KG | Volume: ${asStr(rec.total_cbm)} CBM`
    );
    if (rec.shipping_marks) lines.push(`Shipping Marks: ${asStr(rec.shipping_marks)}`);
  } else {
    lines.push(`IRREVOCABLE LETTER OF CREDIT — MT700 (${docId}${filename ? ` · ${filename}` : ''})`);
    lines.push(`L/C Number: ${lcNumber} | Issue Date: ${asStr(rec.issue_date)} | Expiry: ${asStr(rec.expiry_date)}`);
    lines.push(`Latest Shipment Date: ${asStr(rec.latest_shipment_date)} | Presentation: ${asStr(rec.presentation_period_days)} days`);
    lines.push(`Applicant: ${buyerName}`);
    lines.push(`Beneficiary: ${exporterName}`);
    lines.push(`Issuing Bank: ${asStr(rec.issuing_bank)} | Advising Bank: ${asStr(rec.advising_bank)}`);
    lines.push(
      `Amount: ${formattedAmount} (Tolerance: +${asStr(rec.tolerance_plus_percent)}% / -${asStr(rec.tolerance_minus_percent)}%)`
    );
    lines.push(`Port of Loading: ${portOfLoading} -> Port of Discharge: ${portOfDischarge}`);
    lines.push(`Incoterm: ${asStr(rec.incoterm)}`);
  }

  const rawText = lines.join('\n');

  return {
    docType,
    rawText,
    parsed: {
      docType,
      filename: filename || DOC_BY_ID.get(docId)?.filename,
      rawText,
      docNumber,
      lcNumber,
      exporterName,
      buyerName,
      poNumbers,
      portOfLoading,
      portOfDischarge,
      shipDate,
      totalQuantityPcs,
      totalCartons,
      grossWeightKg,
      netWeightKg,
      totalAmountUsd: formattedAmount,
      hsCodes,
    },
  };
}

export function getAllTruthDocIds(): string[] {
  return Object.keys(TRUTH_ALL);
}
