export type ReadableDocType = 'invoice' | 'packing_list' | 'bill_of_lading' | 'utilization_declaration';

export interface RequirementRow {
  id: string;
  kind: 'document' | 'condition';
  label: string;
  stage: 'ship' | 'bank';
  source: 'lc' | 'manual';
  /** null = we cannot read this document; a person attaches the file or ticks the condition. */
  doc_type: ReadableDocType | null;
  originals: number | null;
  copies: number | null;
  document_id: string | null;
  done_at: string | null;
  waived_reason: string | null;
}

export type WantedRequirement = Pick<RequirementRow, 'kind' | 'label' | 'stage' | 'doc_type' | 'originals' | 'copies'>;

// Mirrors worker/app/rules/requirements.py. Both sides are tested against
// worker/tests/fixtures/required_docs_cases.json; change them together.
const DOC_PATTERNS: [ReadableDocType, RegExp][] = [
  ['invoice', /\binvoices?\b/],
  ['packing_list', /\bpacking\b/],
  ['bill_of_lading', /\blading\b|\bb\/l\b|\bair ?way ?bills?\b|\bawb\b/],
  ['utilization_declaration', /\butili[sz]ation declaration\b|\bud\b/],
];
const UNREADABLE =
  /\bcertificates?\b|\binsurance\b|\bpolicy\b|\bstatement\b|\bdrafts?\b|\bbills? of exchange\b|\bshipping advice\b|\bcourier\b/;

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

/** Checklist rows the LC asks for (46A documents, 47A conditions), unique by kind and label. */
export function requirementRows(lc: { required_documents?: unknown; additional_conditions?: unknown } | null): WantedRequirement[] {
  const rows = new Map<string, WantedRequirement>();
  const add = (row: WantedRequirement) => {
    const key = `${row.kind}:${row.label}`;
    if (!rows.has(key)) rows.set(key, row);
  };
  for (const entry of Array.isArray(lc?.required_documents) ? lc.required_documents : []) {
    const item = (typeof entry === 'object' && entry !== null ? entry : { document: entry }) as {
      document?: unknown;
      originals?: number | null;
      copies?: number | null;
    };
    const label = String(item.document ?? '').trim();
    if (!label) continue;
    const found = classifyRequiredDocument(label);
    const types: (ReadableDocType | null)[] = found.length > 0 ? found : [null];
    for (const type of types) {
      add({
        kind: 'document',
        label: types.length === 1 ? label : `${label} (${String(type).replaceAll('_', ' ')})`,
        stage: type === 'invoice' || type === 'packing_list' ? 'ship' : 'bank',
        doc_type: type,
        originals: item.originals ?? null,
        copies: item.copies ?? null,
      });
    }
  }
  for (const entry of Array.isArray(lc?.additional_conditions) ? lc.additional_conditions : []) {
    const label = String(entry ?? '').trim();
    if (label) add({ kind: 'condition', label, stage: 'bank', doc_type: null, originals: null, copies: null });
  }
  return [...rows.values()];
}
