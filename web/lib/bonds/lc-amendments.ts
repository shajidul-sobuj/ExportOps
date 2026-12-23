/**
 * LC amendment diff helper & persistence for `public.lc_amendments` (M5).
 * Pure diff logic + server-side atomic recording via `record_lc_amendment` RPC.
 */

export interface FieldChange {
  before: unknown;
  after: unknown;
}

export type LcChangedFields = Record<string, FieldChange>;

export interface LcAmendmentRow {
  id: string;
  company_id: string;
  lc_id: string;
  amendment_no: number;
  changed_fields: LcChangedFields;
  source_document_id: string | null;
  created_by: string | null;
  created_at: string;
}

export const LC_AMENDMENT_FIELDS = [
  'issue_date',
  'expiry_date',
  'latest_shipment_date',
  'presentation_days',
  'applicant_name',
  'beneficiary_name',
  'issuing_bank',
  'advising_bank',
  'currency',
  'amount',
  'tol_plus',
  'tol_minus',
  'partial_allowed',
  'transhipment_allowed',
  'incoterm',
  'port_of_loading',
  'port_of_discharge',
  'required_documents',
] as const;

export type LcAmendmentField = (typeof LC_AMENDMENT_FIELDS)[number];

const MONEY_FIELDS = new Set<string>(['amount']);
const NUMERIC_FIELDS = new Set<string>(['tol_plus', 'tol_minus', 'presentation_days']);
const BOOLEAN_FIELDS = new Set<string>(['partial_allowed', 'transhipment_allowed']);
const JSON_FIELDS = new Set<string>(['required_documents']);

function roundMoney2(n: number): number {
  return Math.round(n * 100) / 100;
}

function normalizeFieldValue(field: string, raw: unknown): unknown {
  if (raw === undefined || raw === null) return null;

  if (MONEY_FIELDS.has(field)) {
    const n = typeof raw === 'number' ? raw : Number(raw);
    return Number.isFinite(n) ? roundMoney2(n) : null;
  }

  if (NUMERIC_FIELDS.has(field)) {
    const n = typeof raw === 'number' ? raw : Number(raw);
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
  }

  if (BOOLEAN_FIELDS.has(field)) {
    if (typeof raw === 'boolean') return raw;
    return null;
  }

  if (JSON_FIELDS.has(field)) {
    return Array.isArray(raw) ? raw : [];
  }

  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  return raw;
}

function valuesEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null) return false;
  if (typeof a === 'object' && typeof b === 'object') {
    return JSON.stringify(a) === JSON.stringify(b);
  }
  return false;
}

/**
 * Compute `{ field: { before, after } }` across tracked LC term columns.
 * Only compares fields present in `after` so partial patches work identically to full row updates.
 */
export function computeLcAmendmentDiff(
  before: Record<string, unknown> | null | undefined,
  after: Record<string, unknown> | null | undefined
): LcChangedFields {
  if (!before || !after) return {};
  const diff: LcChangedFields = {};

  for (const field of LC_AMENDMENT_FIELDS) {
    if (!(field in after) || after[field] === undefined) continue;
    const prevVal = normalizeFieldValue(field, before[field]);
    const nextVal = normalizeFieldValue(field, after[field]);
    if (!valuesEqual(prevVal, nextVal)) {
      diff[field] = { before: prevVal, after: nextVal };
    }
  }

  return diff;
}

type DbLike = {
  rpc?: (
    fn: string,
    params: Record<string, unknown>
  ) => Promise<{ data: unknown; error: unknown }> | unknown;
  from?: (table: string) => unknown;
};

/**
 * Records an amendment diff row in `public.lc_amendments` if at least one field changed.
 * Uses the atomic `record_lc_amendment` SQL RPC when available (real Postgres & demo client),
 * and falls back gracefully in minimal unit-test mocks.
 */
export async function recordLcAmendment(params: {
  supabase: unknown;
  companyId: string;
  lcId: string;
  changedFields: LcChangedFields;
  sourceDocumentId?: string | null;
  userId?: string | null;
}): Promise<LcAmendmentRow | null> {
  if (Object.keys(params.changedFields).length === 0) {
    return null;
  }

  const db = params.supabase as DbLike | null | undefined;
  if (!db) return null;

  try {
    if (typeof db.rpc === 'function') {
      const res = (await db.rpc('record_lc_amendment', {
        p_company_id: params.companyId,
        p_lc_id: params.lcId,
        p_changed_fields: params.changedFields,
        p_source_document_id: params.sourceDocumentId ?? null,
        p_created_by: params.userId ?? null,
      })) as { data?: unknown; error?: unknown } | null;

      if (res && !res.error && res.data) {
        const row = Array.isArray(res.data) ? res.data[0] : res.data;
        return (row as LcAmendmentRow) ?? null;
      }
      return null;
    }

    // Fallback for lightweight mocks without `.rpc()`
    if (typeof db.from === 'function') {
      const table = db.from('lc_amendments') as {
        select?: (cols: string) => {
          eq?: (c: string, v: unknown) => {
            eq?: (c: string, v: unknown) => {
              order?: (c: string, opts: { ascending: boolean }) => {
                limit?: (n: number) => Promise<{ data?: Array<{ amendment_no?: number }> | null }>;
              };
            };
          };
        };
        insert?: (row: Record<string, unknown>) => {
          select?: (cols: string) => {
            single?: () => Promise<{ data?: unknown; error?: unknown }>;
          };
        };
      };

      let nextNo = 1;
      const existingQ = table
        ?.select?.('amendment_no')
        ?.eq?.('company_id', params.companyId)
        ?.eq?.('lc_id', params.lcId)
        ?.order?.('amendment_no', { ascending: false })
        ?.limit?.(1);
      if (existingQ) {
        const existingRes = await existingQ;
        const maxNo = existingRes?.data?.[0]?.amendment_no;
        if (typeof maxNo === 'number' && Number.isFinite(maxNo)) {
          nextNo = maxNo + 1;
        }
      }

      const insertQ = table
        ?.insert?.({
          company_id: params.companyId,
          lc_id: params.lcId,
          amendment_no: nextNo,
          changed_fields: params.changedFields,
          source_document_id: params.sourceDocumentId ?? null,
          created_by: params.userId ?? null,
        })
        ?.select?.('*')
        ?.single?.();

      if (insertQ) {
        const insRes = await insertQ;
        if (insRes && !insRes.error && insRes.data) {
          return insRes.data as LcAmendmentRow;
        }
      }
    }
  } catch {
    // Non-fatal in minimal test mocks; real DB errors are returned via RPC above
  }

  return null;
}
