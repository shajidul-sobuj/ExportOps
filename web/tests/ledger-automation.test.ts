import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import crypto from 'crypto';
import { computeLcAmendmentDiff } from '@/lib/bonds/lc-amendments';
import {
  computeShipmentUdQuantity,
  formatUdQty,
  makeUdOverBalanceFingerprint,
} from '@/lib/bonds/ud-utilization';
import { createDemoSupabaseClient, resetDemoTables } from '@/lib/auth/demo-client';
import { DEMO_COMPANY_ID, DEMO_USER_ID } from '@/lib/auth/demo';
import { emptyExtractionFor } from '@/lib/schemas/extraction';

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  createAdminClient: vi.fn(),
  revalidateShipmentsForLc: vi.fn(),
  requireCompanyAuth: vi.fn(),
  writeAuditLog: vi.fn(),
  triggerWorkerValidateShipment: vi.fn(),
  emitWorkspaceNotification: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({
  createClient: mocks.createClient,
  isSupabaseServerConfigured: () => true,
}));
vi.mock('@/lib/shipments/revalidate', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/shipments/revalidate')>()),
  revalidateShipmentsForLc: mocks.revalidateShipmentsForLc,
}));
// Not issued from an order; the refusal itself is covered in order-to-payment.test.ts.
vi.mock('@/lib/orders/issued', () => ({ refuseIfIssued: async () => null }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: mocks.createAdminClient }));
vi.mock('@/lib/auth/tenancy', () => ({
  requireCompanyAuth: mocks.requireCompanyAuth,
  writeAuditLog: mocks.writeAuditLog,
}));
vi.mock('@/lib/worker/client', () => ({
  triggerWorkerValidateShipment: mocks.triggerWorkerValidateShipment,
}));
vi.mock('@/lib/alerts/emit', () => ({
  emitWorkspaceNotification: mocks.emitWorkspaceNotification,
}));

import { PATCH as patchLc } from '@/app/api/lcs/[id]/route';
import { POST as confirmDoc } from '@/app/api/documents/[id]/confirm/route';
import { POST as reopenDoc } from '@/app/api/documents/[id]/reopen/route';
import { PATCH as patchShipment } from '@/app/api/shipments/[id]/route';

const COMPANY = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Alpha Garments Ltd',
  legal_name: null,
  country: 'BD',
  plan: 'pilot' as const,
  plan_expires_at: '2027-01-30T00:00:00Z',
  created_at: '2026-12-01T00:00:00Z',
};
const USER = { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', email: 'rafiq@alpha.bd' };
const LC_ID = '77777777-7777-4777-8777-777777777777';
const SHIP_ID = '22222222-2222-4222-8222-222222222222';
const DOC_ID = '33333333-3333-4333-8333-333333333333';
const BOND_ID = '66666666-6666-4666-8666-666666666666';

function makeReq(url: string, method: string, body?: unknown) {
  return new NextRequest(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe('computeLcAmendmentDiff', () => {
  it('captures before→after diffs and normalizes numeric(18,2) strings vs numbers', () => {
    const before = {
      amount: '120000.00',
      tol_plus: '5.00',
      expiry_date: '2026-12-31',
      latest_shipment_date: '2026-12-20',
      beneficiary_name: 'স্যাম্পল গার্মেন্টস লিমিটেড',
      incoterm: 'FOB Chattogram',
    };
    const after = {
      amount: 125000.556,
      tol_plus: 5,
      expiry_date: '2027-01-15',
      latest_shipment_date: '2026-12-20',
      beneficiary_name: 'স্যাম্পল গার্মেন্টস লিমিটেড',
      incoterm: 'CIF Hamburg',
    };

    const diff = computeLcAmendmentDiff(before, after);
    expect(diff).toEqual({
      amount: { before: 120000, after: 125000.56 },
      expiry_date: { before: '2026-12-31', after: '2027-01-15' },
      incoterm: { before: 'FOB Chattogram', after: 'CIF Hamburg' },
    });
  });

  it('returns an empty diff when no tracked terms changed', () => {
    expect(
      computeLcAmendmentDiff(
        { amount: '120000.00', incoterm: 'FOB', partial_allowed: true },
        { amount: 120000, incoterm: ' FOB ', partial_allowed: true }
      )
    ).toEqual({});
  });
});

describe('computeShipmentUdQuantity & R28 fingerprint parity', () => {
  it('derives weight in KG/MT and money numeric(18,2) from confirmed shipment docs', () => {
    const docs = {
      packing_list: { net_weight_kg: 1740.5, gross_weight_kg: 1920, total_quantity: 6000, quantity_unit: 'PCS' },
      invoice: { total_amount: 52000.456, currency: 'usd', total_quantity: 6000, quantity_unit: 'PCS' },
    };

    expect(computeShipmentUdQuantity({ unit: 'KG' }, docs)).toEqual({
      qtyUsed: 1740.5,
      amountUsed: 52000.46,
      currency: 'USD',
    });

    expect(computeShipmentUdQuantity({ unit: 'MT' }, docs)).toEqual({
      qtyUsed: 1.741,
      amountUsed: 52000.46,
      currency: 'USD',
    });

    expect(computeShipmentUdQuantity({ unit: 'DOZ' }, docs)).toEqual({
      qtyUsed: 500,
      amountUsed: 52000.46,
      currency: 'USD',
    });
  });

  it('returns null when no positive quantity is available', () => {
    expect(computeShipmentUdQuantity({ unit: 'KG' }, { invoice: { total_amount: 1000, currency: 'USD' } })).toBeNull();
  });

  it('produces identical SHA-1 fingerprint format as worker R28 rule', () => {
    expect(formatUdQty(1250.5)).toBe('1250.5');
    expect(formatUdQty(1000.0)).toBe('1000');
    const fp = makeUdOverBalanceFingerprint({
      udDocId: null,
      referenceNo: 'UD-2026-01',
      usedQty: 1250.5,
      allowedQty: 1000,
      unit: 'KG',
    });
    const expected = crypto
      .createHash('sha1')
      .update('R28|||UD UD-2026-01: 1250.5 KG|1000 KG', 'utf8')
      .digest('hex');
    expect(fp).toBe(expected);
  });
});

describe('M5 LC amendment API integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireCompanyAuth.mockResolvedValue({
      ok: true,
      ctx: { user: USER, activeCompany: COMPANY, role: 'admin' },
    });
    mocks.writeAuditLog.mockResolvedValue(undefined);
    mocks.emitWorkspaceNotification.mockResolvedValue(true);
    mocks.triggerWorkerValidateShipment.mockResolvedValue({
      ok: true,
      errors: 0,
      warnings: 0,
      infos: 0,
      shipment_status: 'ready_to_ship',
    });
  });

  it('PATCH /api/lcs/[id] records an amendment diff row via createAdminClient().rpc(record_lc_amendment)', async () => {
    const existing = {
      id: LC_ID,
      company_id: COMPANY.id,
      lc_number: 'LC-2026-0457',
      amount: 110000,
      expiry_date: '2026-12-31',
      tol_plus: 5,
      tol_minus: 5,
    };
    const updated = { ...existing, amount: 120000, expiry_date: '2027-01-15' };
    const tenantRpcSpy = vi.fn();
    const adminRpcSpy = vi.fn().mockResolvedValue({
      data: {
        id: 'amend-1',
        lc_id: LC_ID,
        amendment_no: 1,
        changed_fields: {
          amount: { before: 110000, after: 120000 },
          expiry_date: { before: '2026-12-31', after: '2027-01-15' },
        },
        source_document_id: null,
      },
      error: null,
    });

    mocks.createAdminClient.mockReturnValue({ rpc: adminRpcSpy });
    mocks.createClient.mockResolvedValue({
      rpc: tenantRpcSpy,
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: existing, error: null }),
            }),
          }),
        }),
        update: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: updated, error: null }),
              }),
            }),
          }),
        }),
      }),
    });

    const res = await patchLc(
      makeReq(`http://localhost/api/lcs/${LC_ID}`, 'PATCH', {
        amount: 120000,
        expiry_date: '2027-01-15',
      }),
      { params: Promise.resolve({ id: LC_ID }) }
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.amendment?.amendment_no).toBe(1);
    expect(tenantRpcSpy).not.toHaveBeenCalled();
    // P7: linked shipments are re-checked on the new terms
    expect(mocks.revalidateShipmentsForLc).toHaveBeenCalledTimes(1);
    expect(adminRpcSpy).toHaveBeenCalledWith('record_lc_amendment', {
      p_company_id: COMPANY.id,
      p_lc_id: LC_ID,
      p_changed_fields: {
        amount: { before: 110000, after: 120000 },
        expiry_date: { before: '2026-12-31', after: '2027-01-15' },
      },
      p_source_document_id: null,
      p_created_by: USER.id,
    });
  });

  it('PATCH /api/lcs/[id] surfaces 500 when record_lc_amendment RPC fails', async () => {
    const existing = {
      id: LC_ID,
      company_id: COMPANY.id,
      lc_number: 'LC-2026-0457',
      amount: 110000,
      expiry_date: '2026-12-31',
      tol_plus: 5,
      tol_minus: 5,
    };
    const updated = { ...existing, amount: 120000 };
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    mocks.createAdminClient.mockReturnValue({
      rpc: vi.fn().mockResolvedValue({ data: null, error: { message: 'permission denied' } }),
    });
    mocks.createClient.mockResolvedValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: existing, error: null }),
            }),
          }),
        }),
        update: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: updated, error: null }),
              }),
            }),
          }),
        }),
      }),
    });

    const res = await patchLc(
      makeReq(`http://localhost/api/lcs/${LC_ID}`, 'PATCH', { amount: 120000 }),
      { params: Promise.resolve({ id: LC_ID }) }
    );
    const json = await res.json();

    expect(res.status).toBe(500);
    expect(json.error?.code).toBe('lc_amendment_failed');
    expect(errSpy).toHaveBeenCalled();
    errSpy.mockRestore();
  });

  it('PATCH /api/lcs/[id] keeps demo client in demo mode without calling createAdminClient', async () => {
    mocks.requireCompanyAuth.mockResolvedValue({
      ok: true,
      ctx: { user: USER, activeCompany: COMPANY, role: 'owner', isDemoMode: true },
    });
    const existing = {
      id: LC_ID,
      company_id: COMPANY.id,
      lc_number: 'LC-2026-0457',
      amount: 110000,
    };
    const updated = { ...existing, amount: 115000 };
    const demoRpcSpy = vi.fn().mockResolvedValue({
      data: { id: 'amend-demo-1', lc_id: LC_ID, amendment_no: 2 },
      error: null,
    });

    mocks.createClient.mockResolvedValue({
      rpc: demoRpcSpy,
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: existing, error: null }),
            }),
          }),
        }),
        update: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: updated, error: null }),
              }),
            }),
          }),
        }),
      }),
    });

    const res = await patchLc(
      makeReq(`http://localhost/api/lcs/${LC_ID}`, 'PATCH', { amount: 115000 }),
      { params: Promise.resolve({ id: LC_ID }) }
    );
    expect(res.status).toBe(200);
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
    expect(demoRpcSpy).toHaveBeenCalledWith('record_lc_amendment', expect.objectContaining({ p_lc_id: LC_ID }));
  });

  it('POST /api/documents/[id]/confirm records LC amendment via admin client with source_document_id when updating an existing LC', async () => {
    const existingLc = {
      id: LC_ID,
      company_id: COMPANY.id,
      lc_number: 'LC-2026-0457',
      currency: 'USD',
      amount: 110000,
      expiry_date: '2026-12-31',
      latest_shipment_date: '2026-12-20',
      tol_plus: 5,
      tol_minus: 5,
      required_documents: [],
    };
    const reviewedLc = {
      ...emptyExtractionFor('letter_of_credit'),
      lc_number: 'LC-2026-0457',
      currency: 'USD',
      amount: 125000,
      expiry_date: '2027-01-31',
      latest_shipment_date: '2027-01-15',
      tolerance_plus_percent: 5,
      tolerance_minus_percent: 5,
    };
    const upsertedLc = {
      ...existingLc,
      document_id: DOC_ID,
      amount: 125000,
      expiry_date: '2027-01-31',
      latest_shipment_date: '2027-01-15',
    };
    const rpcSpy = vi.fn().mockResolvedValue({
      data: { id: 'amend-2', amendment_no: 2 },
      error: null,
    });

    mocks.createAdminClient.mockReturnValue({
      rpc: rpcSpy,
      from: vi.fn().mockReturnValue({
        update: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockResolvedValue({ error: null }),
            }),
          }),
        }),
      }),
    });

    mocks.createClient.mockResolvedValue({
      from: vi.fn((table: string) => {
        if (table === 'documents') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: { id: DOC_ID, company_id: COMPANY.id, shipment_id: null, doc_type: 'letter_of_credit', status: 'needs_review' },
                    error: null,
                  }),
                }),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  select: vi.fn().mockReturnValue({
                    single: vi.fn().mockResolvedValue({ data: { id: DOC_ID, status: 'confirmed' }, error: null }),
                  }),
                }),
              }),
            }),
          };
        }
        if (table === 'extractions') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'ext-1', raw_json: reviewedLc }, error: null }),
                  }),
                }),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockResolvedValue({ error: null }),
              }),
            }),
          };
        }
        if (table === 'lcs') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({ data: existingLc, error: null }),
                }),
              }),
            }),
            upsert: vi.fn().mockReturnValue({
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: upsertedLc, error: null }),
              }),
            }),
          };
        }
        return {};
      }),
    });

    const res = await confirmDoc(
      makeReq(`http://localhost/api/documents/${DOC_ID}/confirm`, 'POST', { reviewed_json: reviewedLc }),
      { params: Promise.resolve({ id: DOC_ID }) }
    );

    expect(res.status).toBe(200);
    expect(rpcSpy).toHaveBeenCalledWith(
      'record_lc_amendment',
      expect.objectContaining({
        p_company_id: COMPANY.id,
        p_lc_id: LC_ID,
        p_source_document_id: DOC_ID,
        p_created_by: USER.id,
        p_changed_fields: expect.objectContaining({
          amount: { before: 110000, after: 125000 },
          expiry_date: { before: '2026-12-31', after: '2027-01-31' },
          latest_shipment_date: { before: '2026-12-20', after: '2027-01-15' },
        }),
      })
    );
  });

  it('POST /api/documents/[id]/confirm writes lc.updated audit before recordLcAmendment and stays non-blocking when amendment RPC fails', async () => {
    const existingLc = {
      id: LC_ID,
      company_id: COMPANY.id,
      lc_number: 'LC-2026-0457',
      currency: 'USD',
      amount: 110000,
      expiry_date: '2026-12-31',
      latest_shipment_date: '2026-12-20',
      tol_plus: 5,
      tol_minus: 5,
      required_documents: [],
    };
    const reviewedLc = {
      ...emptyExtractionFor('letter_of_credit'),
      lc_number: 'LC-2026-0457',
      currency: 'USD',
      amount: 125000,
      expiry_date: '2027-01-31',
      latest_shipment_date: '2027-01-15',
      tolerance_plus_percent: 5,
      tolerance_minus_percent: 5,
    };
    const upsertedLc = {
      ...existingLc,
      document_id: DOC_ID,
      amount: 125000,
      expiry_date: '2027-01-31',
      latest_shipment_date: '2027-01-15',
    };
    const callOrder: string[] = [];
    mocks.writeAuditLog.mockImplementation(async (entry: { action?: string }) => {
      if (entry.action) callOrder.push(`audit:${entry.action}`);
    });
    const rpcSpy = vi.fn().mockImplementation(async () => {
      callOrder.push('rpc:record_lc_amendment');
      return { data: null, error: { message: 'rpc down' } };
    });
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    mocks.createAdminClient.mockReturnValue({
      rpc: rpcSpy,
      from: vi.fn().mockReturnValue({
        update: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              in: vi.fn().mockResolvedValue({ error: null }),
            }),
          }),
        }),
      }),
    });

    mocks.createClient.mockResolvedValue({
      from: vi.fn((table: string) => {
        if (table === 'documents') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: { id: DOC_ID, company_id: COMPANY.id, shipment_id: null, doc_type: 'letter_of_credit', status: 'needs_review' },
                    error: null,
                  }),
                }),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  select: vi.fn().mockReturnValue({
                    single: vi.fn().mockResolvedValue({ data: { id: DOC_ID, status: 'confirmed' }, error: null }),
                  }),
                }),
              }),
            }),
          };
        }
        if (table === 'extractions') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'ext-1', raw_json: reviewedLc }, error: null }),
                  }),
                }),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockResolvedValue({ error: null }),
              }),
            }),
          };
        }
        if (table === 'lcs') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({ data: existingLc, error: null }),
                }),
              }),
            }),
            upsert: vi.fn().mockReturnValue({
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: upsertedLc, error: null }),
              }),
            }),
          };
        }
        return {};
      }),
    });

    const res = await confirmDoc(
      makeReq(`http://localhost/api/documents/${DOC_ID}/confirm`, 'POST', { reviewed_json: reviewedLc }),
      { params: Promise.resolve({ id: DOC_ID }) }
    );

    expect(res.status).toBe(200);
    expect(callOrder).toEqual(['audit:document.confirm', 'audit:lc.updated', 'rpc:record_lc_amendment']);
    expect(errSpy).toHaveBeenCalled();
    errSpy.mockRestore();
  });
});

describe('M5 Automatic UD utilisation on shipment transitions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireCompanyAuth.mockResolvedValue({
      ok: true,
      ctx: { user: USER, activeCompany: COMPANY, role: 'admin' },
    });
    mocks.writeAuditLog.mockResolvedValue(undefined);
    mocks.emitWorkspaceNotification.mockResolvedValue(true);
    mocks.triggerWorkerValidateShipment.mockResolvedValue({
      ok: true,
      errors: 0,
      warnings: 0,
      infos: 0,
      shipment_status: 'ready_to_ship',
    });
  });

  it('PATCH /api/shipments/[id] marking shipped posts UD utilization atomically; over-balance creates R28 discrepancy & notification without blocking', async () => {
    const discUpsertSpy = vi.fn().mockResolvedValue({ error: null });
    const rpcSpy = vi.fn().mockResolvedValue({
      data: [
        {
          utilization_id: 'util-auto-1',
          created: true,
          allowed_qty: 1000,
          used_before: 400,
          used_after: 1250,
          remaining_after: -250,
          exceeded: true,
          over_by: 250,
          unit: 'KG',
          reference_no: 'UD-2026-01',
        },
      ],
      error: null,
    });

    const tenantRpcSpy = vi.fn();
    mocks.createAdminClient.mockReturnValue({ rpc: rpcSpy });
    mocks.createClient.mockResolvedValue({
      rpc: tenantRpcSpy,
      from: vi.fn((table: string) => {
        if (table === 'shipments') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: { id: SHIP_ID, company_id: COMPANY.id, reference: 'EXP-01', status: 'ready_to_ship', lc_id: LC_ID },
                    error: null,
                  }),
                }),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  // only a shipment that is still ready may become shipped
                  eq: vi.fn(function (this: unknown, col: string, val: string) {
                    expect([col, val]).toEqual(['status', 'ready_to_ship']);
                    return this;
                  }),
                  select: vi.fn().mockReturnValue({
                    single: vi.fn().mockResolvedValue({
                      data: { id: SHIP_ID, company_id: COMPANY.id, reference: 'EXP-01', status: 'shipped', lc_id: LC_ID },
                      error: null,
                    }),
                  }),
                }),
              }),
            }),
          };
        }
        if (table === 'documents') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    order: vi.fn().mockResolvedValue({
                      data: [
                        { id: 'doc-pl', doc_type: 'packing_list' },
                        { id: 'doc-inv', doc_type: 'invoice' },
                      ],
                      error: null,
                    }),
                  }),
                }),
              }),
            }),
          };
        }
        if (table === 'extractions') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                in: vi.fn().mockReturnValue({
                  eq: vi.fn().mockResolvedValue({
                    data: [
                      { document_id: 'doc-pl', reviewed_json: { net_weight_kg: 850 } },
                      { document_id: 'doc-inv', reviewed_json: { total_amount: 42500.5, currency: 'USD' } },
                    ],
                    error: null,
                  }),
                }),
              }),
            }),
          };
        }
        if (table === 'bond_entries') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    eq: vi.fn().mockResolvedValue({
                      data: [{ id: BOND_ID, reference_no: 'UD-2026-01', unit: 'KG', allowed_qty: 1000, lc_id: LC_ID }],
                      error: null,
                    }),
                  }),
                }),
              }),
            }),
          };
        }
        if (table === 'discrepancies') {
          return { upsert: discUpsertSpy };
        }
        return {};
      }),
    });

    // 0019: R28 findings are written with the server (admin) client.
    const tenantClient = await mocks.createClient();
    mocks.createAdminClient.mockReturnValue({ rpc: rpcSpy, from: tenantClient.from });

    const res = await patchShipment(
      makeReq(`http://localhost/api/shipments/${SHIP_ID}`, 'PATCH', { status: 'shipped' }),
      { params: Promise.resolve({ id: SHIP_ID }) }
    );

    expect(res.status).toBe(200);
    expect(tenantRpcSpy).not.toHaveBeenCalled();
    expect(rpcSpy).toHaveBeenCalledWith(
      'post_auto_ud_utilization',
      expect.objectContaining({
        p_company_id: COMPANY.id,
        p_bond_entry_id: BOND_ID,
        p_shipment_id: SHIP_ID,
        p_qty_used: 850,
        p_amount_used: 42500.5,
        p_currency: 'USD',
      })
    );
    expect(discUpsertSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        rule_id: 'R28',
        severity: 'warning',
        shipment_id: SHIP_ID,
        field_a: 'bond_utilizations.qty_used',
        value_a: 'UD UD-2026-01: 1250 KG',
        value_b: '1000 KG',
      }),
      { onConflict: 'shipment_id,fingerprint' }
    );
    expect(mocks.emitWorkspaceNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'bond_low',
        severity: 'error',
        bondEntryId: BOND_ID,
        shipmentId: SHIP_ID,
      })
    );
    expect(mocks.writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'bond.utilization_auto_exceeded', entityId: 'util-auto-1' })
    );
  });

  it('PATCH /api/shipments/[id] reopening a shipped shipment reverses auto UD utilization & resolves R28', async () => {
    const resolveEqFinal = vi.fn().mockResolvedValue({ error: null });
    const rpcSpy = vi.fn().mockResolvedValue({
      data: [
        {
          utilization_id: 'util-auto-1',
          bond_entry_id: BOND_ID,
          qty_used: 850,
          amount_used: 42500.5,
          reference_no: 'UD-2026-01',
          unit: 'KG',
        },
      ],
      error: null,
    });

    const tenantRpcSpy = vi.fn();
    mocks.createAdminClient.mockReturnValue({ rpc: rpcSpy });
    mocks.createClient.mockResolvedValue({
      rpc: tenantRpcSpy,
      from: vi.fn((table: string) => {
        if (table === 'shipments') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: { id: SHIP_ID, company_id: COMPANY.id, reference: 'EXP-01', status: 'shipped', lc_id: LC_ID },
                    error: null,
                  }),
                }),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  select: vi.fn().mockReturnValue({
                    single: vi.fn().mockResolvedValue({
                      data: { id: SHIP_ID, company_id: COMPANY.id, reference: 'EXP-01', status: 'in_progress', lc_id: LC_ID },
                      error: null,
                    }),
                  }),
                }),
              }),
            }),
          };
        }
        if (table === 'discrepancies') {
          return {
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    eq: vi.fn().mockReturnValue({
                      eq: resolveEqFinal,
                    }),
                  }),
                }),
              }),
            }),
          };
        }
        return {};
      }),
    });

    // 0019: R28 findings are written with the server (admin) client.
    const tenantClient = await mocks.createClient();
    mocks.createAdminClient.mockReturnValue({ rpc: rpcSpy, from: tenantClient.from });

    const res = await patchShipment(
      makeReq(`http://localhost/api/shipments/${SHIP_ID}`, 'PATCH', { status: 'in_progress' }),
      { params: Promise.resolve({ id: SHIP_ID }) }
    );

    expect(res.status).toBe(200);
    expect(tenantRpcSpy).not.toHaveBeenCalled();
    expect(rpcSpy).toHaveBeenCalledWith('reverse_auto_ud_utilization', {
      p_company_id: COMPANY.id,
      p_shipment_id: SHIP_ID,
    });
    expect(resolveEqFinal).toHaveBeenCalledWith('status', 'open');
    expect(mocks.writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'bond.utilization_auto_reversed', entityId: 'util-auto-1' })
    );
  });

  it('POST /api/documents/[id]/reopen reverses auto UD utilization via admin client when shipment is not shipped', async () => {
    const rpcSpy = vi.fn().mockResolvedValue({
      data: [{ utilization_id: 'util-auto-2', bond_entry_id: BOND_ID, qty_used: 500, amount_used: 20000, reference_no: 'UD-1', unit: 'KG' }],
      error: null,
    });
    const tenantRpcSpy = vi.fn();

    mocks.createAdminClient.mockReturnValue({ rpc: rpcSpy });
    mocks.createClient.mockResolvedValue({
      rpc: tenantRpcSpy,
      from: vi.fn((table: string) => {
        if (table === 'documents') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: { id: DOC_ID, status: 'confirmed', shipment_id: SHIP_ID },
                    error: null,
                  }),
                }),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  select: vi.fn().mockReturnValue({
                    single: vi.fn().mockResolvedValue({ data: { id: DOC_ID, status: 'needs_review' }, error: null }),
                  }),
                }),
              }),
            }),
          };
        }
        if (table === 'shipments') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({ data: { id: SHIP_ID, status: 'ready_to_ship' }, error: null }),
                }),
              }),
            }),
          };
        }
        return {};
      }),
    });

    const res = await reopenDoc(makeReq(`http://localhost/api/documents/${DOC_ID}/reopen`, 'POST'), {
      params: Promise.resolve({ id: DOC_ID }),
    });
    expect(res.status).toBe(200);
    expect(tenantRpcSpy).not.toHaveBeenCalled();
    expect(rpcSpy).toHaveBeenCalledWith('reverse_auto_ud_utilization', {
      p_company_id: COMPANY.id,
      p_shipment_id: SHIP_ID,
    });
  });

  it('PATCH /api/shipments/[id] restores previous status via admin client on UD RPC failure and POST /reopen returns 500', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const rollbackEqId = vi.fn().mockResolvedValue({ error: null });
    const rollbackEqCompany = vi.fn().mockReturnValue({ eq: rollbackEqId });
    const rollbackUpdate = vi.fn().mockReturnValue({ eq: rollbackEqCompany });

    mocks.createAdminClient.mockReturnValue({
      rpc: vi.fn().mockResolvedValue({ data: null, error: { message: 'rpc failed' } }),
      from: vi.fn((table: string) => {
        if (table === 'shipments') {
          return { update: rollbackUpdate };
        }
        return {};
      }),
    });

    mocks.createClient.mockResolvedValue({
      from: vi.fn((table: string) => {
        if (table === 'shipments') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: { id: SHIP_ID, company_id: COMPANY.id, reference: 'EXP-01', status: 'shipped', lc_id: LC_ID },
                    error: null,
                  }),
                }),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  select: vi.fn().mockReturnValue({
                    single: vi.fn().mockResolvedValue({
                      data: { id: SHIP_ID, company_id: COMPANY.id, reference: 'EXP-01', status: 'in_progress', lc_id: LC_ID },
                      error: null,
                    }),
                  }),
                }),
              }),
            }),
          };
        }
        if (table === 'documents') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: { id: DOC_ID, status: 'confirmed', shipment_id: SHIP_ID },
                    error: null,
                  }),
                }),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  select: vi.fn().mockReturnValue({
                    single: vi.fn().mockResolvedValue({ data: { id: DOC_ID, status: 'needs_review' }, error: null }),
                  }),
                }),
              }),
            }),
          };
        }
        return {};
      }),
    });

    const shipRes = await patchShipment(
      makeReq(`http://localhost/api/shipments/${SHIP_ID}`, 'PATCH', { status: 'in_progress' }),
      { params: Promise.resolve({ id: SHIP_ID }) }
    );
    expect(shipRes.status).toBe(500);
    expect((await shipRes.json()).error?.code).toBe('ud_utilization_failed');
    expect(rollbackUpdate).toHaveBeenCalledWith({ status: 'shipped' });
    expect(rollbackEqCompany).toHaveBeenCalledWith('company_id', COMPANY.id);
    expect(rollbackEqId).toHaveBeenCalledWith('id', SHIP_ID);

    mocks.createClient.mockResolvedValue({
      from: vi.fn((table: string) => {
        if (table === 'shipments') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: { id: SHIP_ID, status: 'ready_to_ship' },
                    error: null,
                  }),
                }),
              }),
            }),
          };
        }
        if (table === 'documents') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: { id: DOC_ID, status: 'confirmed', shipment_id: SHIP_ID },
                    error: null,
                  }),
                }),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  select: vi.fn().mockReturnValue({
                    single: vi.fn().mockResolvedValue({ data: { id: DOC_ID, status: 'needs_review' }, error: null }),
                  }),
                }),
              }),
            }),
          };
        }
        return {};
      }),
    });

    const reopenRes = await reopenDoc(makeReq(`http://localhost/api/documents/${DOC_ID}/reopen`, 'POST'), {
      params: Promise.resolve({ id: DOC_ID }),
    });
    expect(reopenRes.status).toBe(500);
    expect((await reopenRes.json()).error?.code).toBe('ud_utilization_reversal_failed');
    expect(errSpy).toHaveBeenCalled();
    errSpy.mockRestore();
  });

  it('PATCH /api/shipments/[id] rejects computed UD quantity <= 0 or >= 1e15 before updating status', async () => {
    for (const badWeight of [0.0001, 1e15]) {
      const shipmentUpdateSpy = vi.fn();
      mocks.createClient.mockResolvedValue({
        from: vi.fn((table: string) => {
          if (table === 'shipments') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    maybeSingle: vi.fn().mockResolvedValue({
                      data: { id: SHIP_ID, company_id: COMPANY.id, reference: 'EXP-01', status: 'ready_to_ship', lc_id: LC_ID },
                      error: null,
                    }),
                  }),
                }),
              }),
              update: shipmentUpdateSpy,
            };
          }
          if (table === 'documents') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    eq: vi.fn().mockReturnValue({
                      order: vi.fn().mockResolvedValue({
                        data: [{ id: 'doc-pl', doc_type: 'packing_list' }],
                        error: null,
                      }),
                    }),
                  }),
                }),
              }),
            };
          }
          if (table === 'extractions') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  in: vi.fn().mockReturnValue({
                    eq: vi.fn().mockResolvedValue({
                      data: [{ document_id: 'doc-pl', reviewed_json: { net_weight_kg: badWeight } }],
                      error: null,
                    }),
                  }),
                }),
              }),
            };
          }
          if (table === 'bond_entries') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    eq: vi.fn().mockReturnValue({
                      eq: vi.fn().mockResolvedValue({
                        data: [{ id: BOND_ID, reference_no: 'UD-2026-01', unit: 'KG', allowed_qty: 1000, lc_id: LC_ID }],
                        error: null,
                      }),
                    }),
                  }),
                }),
              }),
            };
          }
          return {};
        }),
      });

      const res = await patchShipment(
        makeReq(`http://localhost/api/shipments/${SHIP_ID}`, 'PATCH', { status: 'shipped' }),
        { params: Promise.resolve({ id: SHIP_ID }) }
      );
      expect(res.status).toBe(400);
      expect((await res.json()).error?.code).toBe('invalid_ud_quantity');
      expect(shipmentUpdateSpy).not.toHaveBeenCalled();
    }
  });
});

describe('Demo sandbox ledger automation RPCs & seeded amendment', () => {
  beforeEach(() => {
    resetDemoTables('m5-test');
  });

  it('seeds sample LC amendment #1 and supports sequential record_lc_amendment + idempotent/reversible UD RPCs', async () => {
    const demo = createDemoSupabaseClient(null, 'm5-test');
    const demoLcId = '00000000-0000-4000-8000-000000000201';
    const demoBondId = '00000000-0000-4000-8000-000000000401';
    const demoShipId = '00000000-0000-4000-8000-000000000301';

    const { data: initial } = await demo
      .from('lc_amendments')
      .select('*')
      .eq('company_id', DEMO_COMPANY_ID)
      .eq('lc_id', demoLcId)
      .order('amendment_no', { ascending: false });
    expect(initial).toHaveLength(1);
    expect(initial?.[0]?.amendment_no).toBe(1);

    const { data: nextAmend } = await demo.rpc('record_lc_amendment', {
      p_company_id: DEMO_COMPANY_ID,
      p_lc_id: demoLcId,
      p_changed_fields: { incoterm: { before: 'FOB Chattogram', after: 'CIF Hamburg' } },
      p_source_document_id: null,
      p_created_by: DEMO_USER_ID,
    });
    expect((nextAmend as { amendment_no: number }).amendment_no).toBe(2);

    // Idempotent auto UD post: existing demo manual utilizations total 8000/10000 KG, so +2500 exceeds by 500 KG
    const first = await demo.rpc('post_auto_ud_utilization', {
      p_company_id: DEMO_COMPANY_ID,
      p_bond_entry_id: demoBondId,
      p_shipment_id: demoShipId,
      p_qty_used: 2500,
      p_amount_used: 78000,
      p_currency: 'USD',
      p_used_on: '2026-12-23',
      p_note: 'Auto-posted',
      p_actor_id: DEMO_USER_ID,
    });
    const r1 = (first.data as Array<Record<string, unknown>>)[0];
    expect(r1.created).toBe(true);
    expect(r1.exceeded).toBe(true);
    expect(r1.over_by).toBe(500);

    const second = await demo.rpc('post_auto_ud_utilization', {
      p_company_id: DEMO_COMPANY_ID,
      p_bond_entry_id: demoBondId,
      p_shipment_id: demoShipId,
      p_qty_used: 2500,
      p_amount_used: 78000,
      p_currency: 'USD',
      p_used_on: '2026-12-23',
      p_note: 'Auto-posted',
      p_actor_id: DEMO_USER_ID,
    });
    const r2 = (second.data as Array<Record<string, unknown>>)[0];
    expect(r2.created).toBe(false);
    expect(r2.utilization_id).toBe(r1.utilization_id);

    // Reversal deletes only the auto row, preserving the 2 manual rows (8000 KG)
    const rev = await demo.rpc('reverse_auto_ud_utilization', {
      p_company_id: DEMO_COMPANY_ID,
      p_shipment_id: demoShipId,
    });
    expect((rev.data as unknown[]).length).toBe(1);

    const { data: bal } = await demo
      .from('bond_balances')
      .select('*')
      .eq('company_id', DEMO_COMPANY_ID)
      .eq('bond_entry_id', demoBondId)
      .maybeSingle();
    expect(Number(bal?.used)).toBe(8000);
  });
});
