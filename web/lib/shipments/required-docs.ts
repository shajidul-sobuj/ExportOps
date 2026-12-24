export type ReadableDocType = 'invoice' | 'packing_list' | 'bill_of_lading' | 'utilization_declaration';

export interface RequiredDocRow {
  label: string;
  /** null = we cannot read this document type; a person ticks it in the checklist. */
  extractableType: ReadableDocType | null;
}

// Mirrors worker/app/rules/rules_completeness.py (R21). Both sides are tested against
// worker/tests/fixtures/required_docs_cases.json; change them together.
const DOC_PATTERNS: [ReadableDocType, RegExp][] = [
  ['invoice', /\binvoices?\b/],
  ['packing_list', /\bpacking\b/],
  ['bill_of_lading', /\blading\b|\bb\/l\b|\bair ?way ?bills?\b|\bawb\b/],
  ['utilization_declaration', /\butili[sz]ation declaration\b|\bud\b/],
];
const UNREADABLE =
  /\bcertificates?\b|\binsurance\b|\bpolicy\b|\bstatement\b|\bdrafts?\b|\bbills? of exchange\b|\bshipping advice\b|\bcourier\b/;

const DEFAULT_ROWS: RequiredDocRow[] = [
  { label: 'Commercial Invoice', extractableType: 'invoice' },
  { label: 'Packing List', extractableType: 'packing_list' },
];

/** Readable doc types named by one LC required-document line ([] = a person must confirm it). */
export function classifyRequiredDocument(label: string): ReadableDocType[] {
  const text = label.toLowerCase().split(/\s+/).filter(Boolean).join(' ');
  const hits = DOC_PATTERNS.map(([type, pattern]) => ({ type, at: text.search(pattern) }))
    .filter((hit) => hit.at >= 0)
    .sort((a, b) => a.at - b.at);
  if (hits.length === 0) return [];
  const unreadableAt = text.search(UNREADABLE);
  if (unreadableAt >= 0 && unreadableAt < hits[0].at) return [];
  return hits.map((hit) => hit.type);
}

/** Checklist rows for a shipment, one per readable type plus one per document a person must tick. */
export function buildRequiredDocChecklist(lcRequiredDocs: unknown): RequiredDocRow[] {
  if (!Array.isArray(lcRequiredDocs)) return DEFAULT_ROWS;
  const rows: RequiredDocRow[] = [];
  for (const item of lcRequiredDocs) {
    const raw = typeof item === 'object' && item !== null ? (item as { document?: unknown }).document : item;
    const label = String(raw ?? '').trim();
    if (!label) continue;
    const types = classifyRequiredDocument(label);
    if (types.length === 0) {
      if (!rows.some((r) => r.label === label)) rows.push({ label, extractableType: null });
      continue;
    }
    for (const type of types) {
      if (rows.some((r) => r.extractableType === type)) continue;
      rows.push({ label: types.length === 1 ? label : `${label} (${type})`, extractableType: type });
    }
  }
  return rows.length > 0 ? rows : DEFAULT_ROWS;
}
