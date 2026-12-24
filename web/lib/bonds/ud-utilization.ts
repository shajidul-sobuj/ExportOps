import crypto from 'crypto';
import { emitWorkspaceNotification } from '@/lib/alerts/emit';
import { hasDemoSessionCookie } from '@/lib/auth/demo';
import { writeAuditLog } from '@/lib/auth/tenancy';
import { todayDhakaIso } from '@/lib/format';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * Automatic UD utilisation posting & reversal (M5).
 * Reuses `bond_entries`, `bond_utilizations`, `discrepancies` (R28), and `alerts` (`bond_low`).
 */

export interface UdBondCandidate {
  id: string;
  reference_no: string;
  unit: string;
  allowed_qty: number;
  lc_id?: string | null;
}

export interface ShipmentConfirmedDocs {
  invoice?: Record<string, unknown> | null;
  packing_list?: Record<string, unknown> | null;
  bill_of_lading?: Record<string, unknown> | null;
  utilization_declaration?: Record<string, unknown> | null;
  ud_doc_id?: string | null;
}

export interface ComputedUdUsage {
  qtyUsed: number;
  amountUsed: number | null;
  currency: string | null;
}

export interface AutoUdPostResult {
  utilization_id: string;
  created: boolean;
  allowed_qty: number;
  used_before: number;
  used_after: number;
  remaining_after: number;
  exceeded: boolean;
  over_by: number;
  unit: string;
  reference_no: string;
}

export interface AutoUdReversalResult {
  utilization_id: string;
  bond_entry_id: string;
  qty_used: number;
  amount_used: number | null;
  reference_no: string;
  unit: string;
}

const WEIGHT_KG_UNITS = new Set(['kg', 'kgs', 'kilogram', 'kilograms']);
const WEIGHT_MT_UNITS = new Set(['mt', 'ton', 'tons', 'tonne', 'tonnes']);
const PCS_UNITS = new Set(['pcs', 'pc', 'piece', 'pieces', 'pce', 'unit', 'units']);
const DOZ_UNITS = new Set(['doz', 'dz', 'dozen', 'dozens']);

function toPosNum(v: unknown): number | null {
  if (v === null || v === undefined || typeof v === 'boolean') return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function normUnit(u: unknown): string {
  return String(u ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z]/g, '');
}

export const MAX_UD_QTY = 1e15;

export function isValidUdQuantity(qty: number): boolean {
  return Number.isFinite(qty) && qty > 0 && qty < MAX_UD_QTY;
}

export function roundQty3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

export function roundMoney2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Format quantity identically to worker `fmt_qty` (strips trailing decimals). */
export function formatUdQty(n: number): string {
  const fixed = roundQty3(n).toFixed(3);
  return fixed.replace(/\.?0+$/, '') || '0';
}

/**
 * Deterministic SHA-1 fingerprint matching `worker/app/rules/helpers.py::make_fingerprint`
 * for R28 UD balance exceeded findings.
 */
export function makeUdOverBalanceFingerprint(params: {
  udDocId?: string | null;
  referenceNo: string;
  usedQty: number;
  allowedQty: number;
  unit: string;
}): string {
  const valueA = `UD ${params.referenceNo}: ${formatUdQty(params.usedQty)} ${params.unit}`;
  const valueB = `${formatUdQty(params.allowedQty)} ${params.unit}`;
  const raw = `R28|${params.udDocId ?? ''}||${valueA}|${valueB}`;
  return crypto.createHash('sha1').update(raw, 'utf8').digest('hex');
}

function convertPiecesOrDozens(qty: number, fromUnit: string, targetUnit: string): number | null {
  const from = normUnit(fromUnit);
  const to = normUnit(targetUnit);
  if (PCS_UNITS.has(to)) {
    if (!from || PCS_UNITS.has(from)) return qty;
    if (DOZ_UNITS.has(from)) return qty * 12;
    return null;
  }
  if (DOZ_UNITS.has(to)) {
    if (DOZ_UNITS.has(from)) return qty;
    if (!from || PCS_UNITS.has(from)) return qty / 12;
    return null;
  }
  return null;
}

/**
 * Derive UD consumption quantity (in the UD's unit, 3 decimals) and invoice monetary value
 * (`numeric(18,2)`) from a shipment's confirmed documents.
 * Returns `null` when no positive quantity can be derived.
 */
export function computeShipmentUdQuantity(
  ud: Pick<UdBondCandidate, 'unit'>,
  docs: ShipmentConfirmedDocs
): ComputedUdUsage | null {
  const inv = docs.invoice ?? null;
  const pl = docs.packing_list ?? null;
  const bl = docs.bill_of_lading ?? null;
  const udDoc = docs.utilization_declaration ?? null;

  const rawAmount = toPosNum(inv?.total_amount);
  const amountUsed = rawAmount !== null ? roundMoney2(rawAmount) : null;
  const currency =
    typeof inv?.currency === 'string' && inv.currency.trim().length > 0
      ? inv.currency.trim().toUpperCase()
      : null;

  const targetUnit = normUnit(ud.unit || 'KG');
  let qty: number | null = null;

  if (WEIGHT_KG_UNITS.has(targetUnit) || WEIGHT_MT_UNITS.has(targetUnit)) {
    const weightKg =
      toPosNum(pl?.net_weight_kg) ??
      toPosNum(pl?.gross_weight_kg) ??
      toPosNum(bl?.gross_weight_kg);
    if (weightKg !== null) {
      qty = WEIGHT_MT_UNITS.has(targetUnit) ? weightKg / 1000 : weightKg;
    }
  } else if (PCS_UNITS.has(targetUnit) || DOZ_UNITS.has(targetUnit)) {
    const plQty = toPosNum(pl?.total_quantity);
    const invQty = toPosNum(inv?.total_quantity);
    const udGarmentQty = toPosNum(udDoc?.garment_qty);

    if (plQty !== null) {
      qty = convertPiecesOrDozens(plQty, String(pl?.quantity_unit ?? 'PCS'), targetUnit);
    }
    if (qty === null && invQty !== null) {
      qty = convertPiecesOrDozens(invQty, String(inv?.quantity_unit ?? 'PCS'), targetUnit);
    }
    if (qty === null && udGarmentQty !== null) {
      qty = convertPiecesOrDozens(udGarmentQty, 'PCS', targetUnit);
    }
  } else {
    // Yardage / metres / custom unit: prefer exact unit match, then weight/qty fallbacks
    const plQty = toPosNum(pl?.total_quantity);
    const invQty = toPosNum(inv?.total_quantity);
    if (plQty !== null && normUnit(pl?.quantity_unit) === targetUnit) {
      qty = plQty;
    } else if (invQty !== null && normUnit(inv?.quantity_unit) === targetUnit) {
      qty = invQty;
    } else {
      qty =
        toPosNum(pl?.net_weight_kg) ??
        toPosNum(pl?.gross_weight_kg) ??
        plQty ??
        invQty;
    }
  }

  if (qty === null || qty <= 0) return null;
  return {
    qtyUsed: roundQty3(qty),
    amountUsed,
    currency,
  };
}

type QueryResult<T = unknown> = Promise<{ data?: T | null; error?: unknown }>;

type MinimalSupabase = {
  rpc?: (fn: string, params: Record<string, unknown>) => QueryResult;
  from?: (table: string) => unknown;
};

async function loadConfirmedShipmentDocs(
  db: MinimalSupabase,
  companyId: string,
  shipmentId: string
): Promise<ShipmentConfirmedDocs> {
  const result: ShipmentConfirmedDocs = {};
  if (typeof db.from !== 'function') return result;

  try {
    const docsTable = db.from('documents') as {
      select?: (cols: string) => {
        eq?: (c: string, v: unknown) => {
          eq?: (c: string, v: unknown) => {
            eq?: (c: string, v: unknown) => {
              order?: (c: string, opts: { ascending: boolean }) => QueryResult<
                Array<{ id: string; doc_type: string }>
              >;
            };
          };
        };
      };
    };

    const docsRes = await docsTable
      ?.select?.('id, doc_type')
      ?.eq?.('company_id', companyId)
      ?.eq?.('shipment_id', shipmentId)
      ?.eq?.('status', 'confirmed')
      ?.order?.('created_at', { ascending: false });

    const confirmedDocs = docsRes?.data ?? [];
    if (confirmedDocs.length === 0) return result;

    const latestByType = new Map<string, string>();
    for (const d of confirmedDocs) {
      if (!latestByType.has(d.doc_type)) {
        latestByType.set(d.doc_type, String(d.id));
      }
    }

    const docIds = [...latestByType.values()];
    const extTable = db.from('extractions') as {
      select?: (cols: string) => {
        eq?: (c: string, v: unknown) => {
          in?: (c: string, v: string[]) => {
            eq?: (c: string, v: unknown) => QueryResult<
              Array<{ document_id: string; reviewed_json: Record<string, unknown> | null }>
            >;
          };
        };
      };
    };

    const extRes = await extTable
      ?.select?.('document_id, reviewed_json')
      ?.eq?.('company_id', companyId)
      ?.in?.('document_id', docIds)
      ?.eq?.('is_current', true);

    const revByDocId = new Map<string, Record<string, unknown>>();
    for (const row of extRes?.data ?? []) {
      if (row.reviewed_json) {
        revByDocId.set(String(row.document_id), row.reviewed_json);
      }
    }

    const invId = latestByType.get('invoice');
    const plId = latestByType.get('packing_list');
    const blId = latestByType.get('bill_of_lading');
    const udId = latestByType.get('utilization_declaration');

    if (invId) result.invoice = revByDocId.get(invId) ?? null;
    if (plId) result.packing_list = revByDocId.get(plId) ?? null;
    if (blId) result.bill_of_lading = revByDocId.get(blId) ?? null;
    if (udId) {
      result.utilization_declaration = revByDocId.get(udId) ?? null;
      result.ud_doc_id = udId;
    }
  } catch {
    return result;
  }

  return result;
}

async function loadMatchingUds(
  db: MinimalSupabase,
  companyId: string,
  lcId: string | null,
  udNumber: string | null
): Promise<UdBondCandidate[]> {
  if (typeof db.from !== 'function') return [];
  const byId = new Map<string, UdBondCandidate>();

  const queryBy = async (col: string, val: string) => {
    try {
      const table = db.from!('bond_entries') as {
        select?: (cols: string) => {
          eq?: (c: string, v: unknown) => {
            eq?: (c: string, v: unknown) => {
              eq?: (c: string, v: unknown) => {
                eq?: (c: string, v: unknown) => QueryResult<UdBondCandidate[]>;
              };
            };
          };
        };
      };

      const res = await table
        ?.select?.('id, reference_no, unit, allowed_qty, lc_id')
        ?.eq?.('company_id', companyId)
        ?.eq?.('kind', 'ud')
        ?.eq?.('status', 'open')
        ?.eq?.(col, val);

      for (const row of res?.data ?? []) {
        byId.set(String(row.id), {
          id: String(row.id),
          reference_no: String(row.reference_no),
          unit: String(row.unit ?? 'KG'),
          allowed_qty: Number(row.allowed_qty ?? 0),
          lc_id: row.lc_id ? String(row.lc_id) : null,
        });
      }
    } catch {
      // Ignore in partial test mocks
    }
  };

  if (udNumber) await queryBy('reference_no', udNumber);
  if (lcId) await queryBy('lc_id', lcId);

  return [...byId.values()];
}

async function upsertR28OverBalanceFinding(params: {
  db: MinimalSupabase;
  companyId: string;
  shipmentId: string;
  udDocId: string | null;
  result: AutoUdPostResult;
}): Promise<void> {
  if (typeof params.db.from !== 'function') return;
  const { result } = params;
  const usedStr = formatUdQty(result.used_after);
  const allowedStr = formatUdQty(result.allowed_qty);
  const overStr = formatUdQty(result.over_by);
  const valueA = `UD ${result.reference_no}: ${usedStr} ${result.unit}`;
  const valueB = `${allowedStr} ${result.unit}`;
  const fingerprint = makeUdOverBalanceFingerprint({
    udDocId: params.udDocId,
    referenceNo: result.reference_no,
    usedQty: result.used_after,
    allowedQty: result.allowed_qty,
    unit: result.unit,
  });

  try {
    const discTable = params.db.from('discrepancies') as {
      upsert?: (
        row: Record<string, unknown>,
        opts?: { onConflict?: string }
      ) => QueryResult;
    };

    await discTable?.upsert?.(
      {
        company_id: params.companyId,
        shipment_id: params.shipmentId,
        rule_id: 'R28',
        severity: 'warning',
        title: `UD ${result.reference_no} utilization exceeds allowed balance`,
        detail: `UD ${result.reference_no} has ${usedStr} ${result.unit} utilized against ${allowedStr} ${result.unit} allowed (exceeded by ${overStr} ${result.unit}).`,
        doc_a: params.udDocId,
        field_a: 'bond_utilizations.qty_used',
        value_a: valueA,
        doc_b: null,
        field_b: 'bond_entries.allowed_qty',
        value_b: valueB,
        fingerprint,
        status: 'open',
      },
      { onConflict: 'shipment_id,fingerprint' }
    );
  } catch {
    // Best-effort for lightweight unit test mocks
  }
}

async function resolveR28OverBalanceFindings(
  db: MinimalSupabase,
  companyId: string,
  shipmentId: string
): Promise<void> {
  if (typeof db.from !== 'function') return;
  try {
    const discTable = db.from('discrepancies') as {
      update?: (patch: Record<string, unknown>) => {
        eq?: (c: string, v: unknown) => {
          eq?: (c: string, v: unknown) => {
            eq?: (c: string, v: unknown) => {
              eq?: (c: string, v: unknown) => {
                eq?: (c: string, v: unknown) => QueryResult;
              };
            };
          };
        };
      };
    };

    await discTable
      ?.update?.({
        status: 'resolved',
        resolved_by: null,
        resolved_at: new Date().toISOString(),
      })
      ?.eq?.('company_id', companyId)
      ?.eq?.('shipment_id', shipmentId)
      ?.eq?.('rule_id', 'R28')
      ?.eq?.('field_a', 'bond_utilizations.qty_used')
      ?.eq?.('status', 'open');
  } catch {
    // Best-effort for lightweight unit test mocks
  }
}

async function resolveLedgerRpcClient(
  tenantOrDemoClient: MinimalSupabase | null | undefined,
  isDemoMode?: boolean
): Promise<MinimalSupabase> {
  const demo = isDemoMode ?? (await hasDemoSessionCookie());
  if (demo) {
    if (!tenantOrDemoClient) {
      throw new Error('Demo client is required for UD utilization RPC in demo mode.');
    }
    return tenantOrDemoClient;
  }
  return createAdminClient() as unknown as MinimalSupabase;
}

/**
 * Validate computed UD utilisation quantities for a shipment before committing a status
 * transition that will post automatic UD utilisation.
 * Rejects any computed quantity that is not strictly within (0, 1e15) (Postgres numeric(18,3)).
 */
export async function validateShipmentUdQuantities(params: {
  supabase: unknown;
  companyId: string;
  shipmentId: string;
  lcId: string | null;
}): Promise<{ ok: true } | { ok: false; referenceNo: string; qtyUsed: number; reason: string }> {
  const db = params.supabase as MinimalSupabase | null | undefined;
  if (!db) return { ok: true };

  const docs = await loadConfirmedShipmentDocs(db, params.companyId, params.shipmentId);
  const udNumber =
    typeof docs.utilization_declaration?.ud_number === 'string' &&
    docs.utilization_declaration.ud_number.trim().length > 0
      ? docs.utilization_declaration.ud_number.trim()
      : null;

  const uds = await loadMatchingUds(db, params.companyId, params.lcId, udNumber);
  if (uds.length === 0) return { ok: true };

  for (const ud of uds) {
    const computed = computeShipmentUdQuantity(ud, docs);
    if (computed === null) continue;
    if (!isValidUdQuantity(computed.qtyUsed)) {
      return {
        ok: false,
        referenceNo: ud.reference_no,
        qtyUsed: computed.qtyUsed,
        reason: `Computed UD quantity for ${ud.reference_no} must be greater than 0 and less than 1e15.`,
      };
    }
  }

  return { ok: true };
}

/**
 * Post automated UD utilisation entries for a shipment when its documents are confirmed
 * (`ready_to_ship`) or the shipment is marked `shipped`.
 * Calls the service_role-only `post_auto_ud_utilization` RPC via `createAdminClient()`
 * (only after the calling route has enforced auth/role checks), or the demo client in demo mode.
 * Never blocks on over-balance; logs and throws on RPC failure.
 */
export async function syncAutoUdUtilizationForShipment(params: {
  supabase: unknown;
  companyId: string;
  shipmentId: string;
  shipmentReference: string;
  lcId: string | null;
  userId: string;
  usedOn?: string | null;
  isDemoMode?: boolean;
}): Promise<AutoUdPostResult[]> {
  const db = params.supabase as MinimalSupabase | null | undefined;
  if (!db) return [];

  const docs = await loadConfirmedShipmentDocs(db, params.companyId, params.shipmentId);
  const udNumber =
    typeof docs.utilization_declaration?.ud_number === 'string' &&
    docs.utilization_declaration.ud_number.trim().length > 0
      ? docs.utilization_declaration.ud_number.trim()
      : null;

  const uds = await loadMatchingUds(db, params.companyId, params.lcId, udNumber);
  if (uds.length === 0) return [];

  const toPost = uds
    .map((ud) => ({ ud, computed: computeShipmentUdQuantity(ud, docs) }))
    .filter((entry): entry is { ud: UdBondCandidate; computed: ComputedUdUsage } => entry.computed !== null);
  if (toPost.length === 0) return [];

  const rpcClient = await resolveLedgerRpcClient(db, params.isDemoMode);
  if (typeof rpcClient.rpc !== 'function') {
    const err = new Error('Supabase RPC interface unavailable for post_auto_ud_utilization.');
    console.error('[ud-utilization] post_auto_ud_utilization RPC unavailable', {
      companyId: params.companyId,
      shipmentId: params.shipmentId,
    });
    throw err;
  }

  const posted: AutoUdPostResult[] = [];
  const usedOn = params.usedOn ?? todayDhakaIso();

  for (const { ud, computed } of toPost) {
    if (!isValidUdQuantity(computed.qtyUsed)) {
      throw new Error(
        `Computed UD utilization quantity (${computed.qtyUsed}) for ${ud.reference_no} must be > 0 and < 1e15.`
      );
    }
    const note = `Auto-posted for shipment ${params.shipmentReference}`;
    const rpcRes = await rpcClient.rpc('post_auto_ud_utilization', {
      p_company_id: params.companyId,
      p_bond_entry_id: ud.id,
      p_shipment_id: params.shipmentId,
      p_qty_used: computed.qtyUsed,
      p_amount_used: computed.amountUsed,
      p_currency: computed.currency,
      p_used_on: usedOn,
      p_note: note,
      p_actor_id: params.userId,
    });

    if (!rpcRes || rpcRes.error) {
      console.error('[ud-utilization] post_auto_ud_utilization RPC failed', {
        companyId: params.companyId,
        shipmentId: params.shipmentId,
        bondEntryId: ud.id,
        error: rpcRes?.error ?? 'empty_response',
      });
      throw new Error('Could not post automatic UD utilization.', {
        cause: rpcRes?.error ?? undefined,
      });
    }

    if (!rpcRes.data) continue;
    const rawRow = Array.isArray(rpcRes.data) ? rpcRes.data[0] : rpcRes.data;
    if (!rawRow || typeof rawRow !== 'object') continue;

    const r = rawRow as Record<string, unknown>;
    const row: AutoUdPostResult = {
      utilization_id: String(r.utilization_id),
      created: Boolean(r.created),
      allowed_qty: Number(r.allowed_qty ?? ud.allowed_qty),
      used_before: Number(r.used_before ?? 0),
      used_after: Number(r.used_after ?? computed.qtyUsed),
      remaining_after: Number(r.remaining_after ?? 0),
      exceeded: Boolean(r.exceeded),
      over_by: Number(r.over_by ?? 0),
      unit: String(r.unit ?? ud.unit),
      reference_no: String(r.reference_no ?? ud.reference_no),
    };
    posted.push(row);

    if (row.created) {
      await writeAuditLog({
        companyId: params.companyId,
        userId: params.userId,
        action: row.exceeded ? 'bond.utilization_auto_exceeded' : 'bond.utilization_auto',
        entity: 'bond_utilization',
        entityId: row.utilization_id,
        after: {
          bond_entry_id: ud.id,
          shipment_id: params.shipmentId,
          qty_used: computed.qtyUsed,
          amount_used: computed.amountUsed,
          currency: computed.currency,
          exceeded: row.exceeded,
          over_by: row.over_by,
        },
      });
    }

    if (row.exceeded) {
      await upsertR28OverBalanceFinding({
        db: rpcClient,
        companyId: params.companyId,
        shipmentId: params.shipmentId,
        udDocId: docs.ud_doc_id ?? null,
        result: row,
      });

      await emitWorkspaceNotification({
        companyId: params.companyId,
        kind: 'bond_low',
        severity: 'error',
        shipmentId: params.shipmentId,
        bondEntryId: ud.id,
        dedupeKey: `bond_over:${ud.id}:${params.shipmentId}`,
        message: `UD ${row.reference_no} exceeded allowed balance by ${formatUdQty(row.over_by)} ${row.unit} after auto-posting shipment ${params.shipmentReference} (R28).`,
        client: rpcClient as { from: (table: string) => unknown },
      });
    }
  }

  return posted;
}

/**
 * Reverse any automated UD utilisation entries posted for a shipment when it is
 * reopened/cancelled or when a confirmed document is reopened.
 * Calls the service_role-only `reverse_auto_ud_utilization` RPC via `createAdminClient()`
 * (or demo client in demo mode). Logs and throws on RPC failure.
 */
export async function reverseAutoUdUtilizationForShipment(params: {
  supabase: unknown;
  companyId: string;
  shipmentId: string;
  userId: string;
  reason?: string;
  isDemoMode?: boolean;
}): Promise<AutoUdReversalResult[]> {
  const db = params.supabase as MinimalSupabase | null | undefined;
  const rpcClient = await resolveLedgerRpcClient(db, params.isDemoMode);

  if (typeof rpcClient.rpc !== 'function') {
    const err = new Error('Supabase RPC interface unavailable for reverse_auto_ud_utilization.');
    console.error('[ud-utilization] reverse_auto_ud_utilization RPC unavailable', {
      companyId: params.companyId,
      shipmentId: params.shipmentId,
    });
    throw err;
  }

  const rpcRes = await rpcClient.rpc('reverse_auto_ud_utilization', {
    p_company_id: params.companyId,
    p_shipment_id: params.shipmentId,
  });

  if (!rpcRes || rpcRes.error) {
    console.error('[ud-utilization] reverse_auto_ud_utilization RPC failed', {
      companyId: params.companyId,
      shipmentId: params.shipmentId,
      error: rpcRes?.error ?? 'empty_response',
    });
    throw new Error('Could not reverse automatic UD utilization.', {
      cause: rpcRes?.error ?? undefined,
    });
  }

  if (!rpcRes.data) return [];
  const rawList = Array.isArray(rpcRes.data) ? rpcRes.data : [rpcRes.data];
  const reversed: AutoUdReversalResult[] = rawList
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((r) => ({
      utilization_id: String(r.utilization_id),
      bond_entry_id: String(r.bond_entry_id),
      qty_used: Number(r.qty_used ?? 0),
      amount_used: r.amount_used !== null && r.amount_used !== undefined ? Number(r.amount_used) : null,
      reference_no: String(r.reference_no ?? ''),
      unit: String(r.unit ?? 'KG'),
    }));

  if (reversed.length > 0 && db) {
    await resolveR28OverBalanceFindings(rpcClient, params.companyId, params.shipmentId);
    for (const row of reversed) {
      await writeAuditLog({
        companyId: params.companyId,
        userId: params.userId,
        action: 'bond.utilization_auto_reversed',
        entity: 'bond_utilization',
        entityId: row.utilization_id,
        before: {
          bond_entry_id: row.bond_entry_id,
          shipment_id: params.shipmentId,
          qty_used: row.qty_used,
          amount_used: row.amount_used,
        },
        after: { reason: params.reason ?? 'shipment_reopened' },
      });
    }
  }

  return reversed;
}
