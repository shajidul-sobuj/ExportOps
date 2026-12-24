/**
 * LC amendment diff helper & persistence for `public.lc_amendments` (M5).
 * Pure diff logic + server-side atomic recording via `record_lc_amendment` RPC.
 */

import { hasDemoSessionCookie } from '@/lib/auth/demo';
import { createAdminClient } from '@/lib/supabase/admin';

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
  'additional_conditions',
] as const;

export type LcAmendmentField = (typeof LC_AMENDMENT_FIELDS)[number];

const MONEY_FIELDS = new Set<string>(['amount']);
const NUMERIC_FIELDS = new Set<string>(['tol_plus', 'tol_minus', 'presentation_days']);
const BOOLEAN_FIELDS = new Set<string>(['partial_allowed', 'transhipment_allowed']);
const JSON_FIELDS = new Set<string>(['required_documents', 'additional_conditions']);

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

/**
 * An amendment document states only the terms it changes, so blank fields keep their current value.
 * Clearing a term on purpose is done by editing the LC itself.
 */
export function mergeAmendedLcTerms<T extends Record<string, unknown>>(
  existing: Record<string, unknown>,
  incoming: T
): T {
  const merged: Record<string, unknown> = { ...incoming };
  for (const field of LC_AMENDMENT_FIELDS) {
    const value = merged[field];
    const blank =
      value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0);
    if (blank && existing[field] !== undefined) merged[field] = existing[field];
  }
  return merged as T;
}

type DbLike = {
  rpc?: (
    fn: string,
    params: Record<string, unknown>
  ) => Promise<{ data: unknown; error: unknown }> | unknown;
  from?: (table: string) => unknown;
};

async function resolveLedgerRpcClient(
  tenantOrDemoClient: DbLike | null | undefined,
  isDemoMode?: boolean
): Promise<DbLike> {
  const demo = isDemoMode ?? (await hasDemoSessionCookie());
  if (demo) {
    if (!tenantOrDemoClient) {
      throw new Error('Demo client is required to record LC amendment in demo mode.');
    }
    return tenantOrDemoClient;
  }
  return createAdminClient() as unknown as DbLike;
}

/**
 * Records an amendment diff row in `public.lc_amendments` if at least one field changed.
 * Calls the service_role-only `record_lc_amendment` SQL RPC via `createAdminClient()`
 * (after the calling route has already enforced auth/role checks), or via the demo client
 * in demo mode. Logs and throws on RPC failure so callers never treat errors as silent success.
 */
export async function recordLcAmendment(params: {
  supabase: unknown;
  companyId: string;
  lcId: string;
  changedFields: LcChangedFields;
  sourceDocumentId?: string | null;
  userId?: string | null;
  isDemoMode?: boolean;
}): Promise<LcAmendmentRow | null> {
  if (Object.keys(params.changedFields).length === 0) {
    return null;
  }

  const rpcClient = await resolveLedgerRpcClient(
    params.supabase as DbLike | null | undefined,
    params.isDemoMode
  );

  if (typeof rpcClient.rpc !== 'function') {
    const err = new Error('Supabase RPC interface unavailable for record_lc_amendment.');
    console.error('[lc-amendments] record_lc_amendment RPC unavailable', {
      companyId: params.companyId,
      lcId: params.lcId,
    });
    throw err;
  }

  const res = (await rpcClient.rpc('record_lc_amendment', {
    p_company_id: params.companyId,
    p_lc_id: params.lcId,
    p_changed_fields: params.changedFields,
    p_source_document_id: params.sourceDocumentId ?? null,
    p_created_by: params.userId ?? null,
  })) as { data?: unknown; error?: unknown } | null;

  if (!res || res.error || !res.data) {
    console.error('[lc-amendments] record_lc_amendment RPC failed', {
      companyId: params.companyId,
      lcId: params.lcId,
      error: res?.error ?? 'empty_response',
    });
    throw new Error('Could not record LC amendment history.', {
      cause: res?.error ?? undefined,
    });
  }

  const row = Array.isArray(res.data) ? res.data[0] : res.data;
  if (!row || typeof row !== 'object') {
    console.error('[lc-amendments] record_lc_amendment returned unexpected payload', {
      companyId: params.companyId,
      lcId: params.lcId,
    });
    throw new Error('Could not record LC amendment history.');
  }

  return row as LcAmendmentRow;
}
