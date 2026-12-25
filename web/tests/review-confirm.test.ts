import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import {
  containsBengali,
  diffChangedFields,
  emptyExtractionFor,
  getMissingConfirmFields,
} from '@/lib/schemas/extraction';

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  createAdminClient: vi.fn(),
  requireCompanyAuth: vi.fn(),
  writeAuditLog: vi.fn(),
  triggerWorkerValidateShipment: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({
  createClient: mocks.createClient,
}));

// Not issued from an order; the refusal itself is covered in order-to-payment.test.ts.
vi.mock('@/lib/orders/issued', () => ({ refuseIfIssued: async () => null }));
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: mocks.createAdminClient,
}));

vi.mock('@/lib/auth/tenancy', () => ({
  requireCompanyAuth: mocks.requireCompanyAuth,
  writeAuditLog: mocks.writeAuditLog,
}));

vi.mock('@/lib/worker/client', () => ({
  triggerWorkerValidateShipment: mocks.triggerWorkerValidateShipment,
}));

import { POST as confirmPost } from '@/app/api/documents/[id]/confirm/route';
import { POST as draftPost } from '@/app/api/documents/[id]/draft/route';
import { POST as reopenPost } from '@/app/api/documents/[id]/reopen/route';
import { GET as signedUrlGet } from '@/app/api/documents/[id]/signed-url/route';
import { DELETE as deleteDoc } from '@/app/api/documents/[id]/route';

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
const DOC_ID = '33333333-3333-4333-8333-333333333333';
const LC_ID = '44444444-4444-4444-8444-444444444444';

function makeReq(url: string, method: string, body?: unknown) {
  return new NextRequest(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe('Extraction schema helpers', () => {
  it('detects missing required fields for confirm by document type', () => {
    expect(getMissingConfirmFields('invoice', emptyExtractionFor('invoice'))).toEqual([
      'invoice_number',
      'total_amount',
      'currency',
    ]);
    expect(getMissingConfirmFields('packing_list', emptyExtractionFor('packing_list'))).toEqual([
      'total_quantity',
    ]);
    expect(
      getMissingConfirmFields('letter_of_credit', emptyExtractionFor('letter_of_credit'))
    ).toEqual(['lc_number', 'amount', 'currency', 'expiry_date']);
  });

  it('computes changed_fields diff and detects Bengali script', () => {
    expect(
      diffChangedFields(
        { invoice_number: 'INV-1', total_amount: 100, currency: 'USD' },
        { invoice_number: 'INV-1', total_amount: 120, currency: 'USD' }
      )
    ).toEqual(['total_amount']);

    expect(containsBengali('স্যাম্পল গার্মেন্টস লিমিটেড')).toBe(true);
    expect(containsBengali('Sample Garments Ltd')).toBe(false);
  });
});

describe('Day 3 Review & Confirm API routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireCompanyAuth.mockResolvedValue({
      ok: true,
      ctx: { user: USER, activeCompany: COMPANY, role: 'admin' },
    });
    mocks.writeAuditLog.mockResolvedValue(undefined);
    mocks.triggerWorkerValidateShipment.mockResolvedValue({
      ok: true,
      errors: 0,
      warnings: 0,
      infos: 0,
      shipment_status: 'ready_to_ship',
    });
  });

  it('POST /api/documents/[id]/confirm blocks missing required invoice fields with 400', async () => {
    mocks.createClient.mockResolvedValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: DOC_ID, company_id: COMPANY.id, shipment_id: null, doc_type: 'invoice', status: 'needs_review' },
                error: null,
              }),
            }),
          }),
        }),
      }),
    });

    const res = await confirmPost(
      makeReq(`http://localhost/api/documents/${DOC_ID}/confirm`, 'POST', {
        reviewed_json: emptyExtractionFor('invoice'),
      }),
      { params: Promise.resolve({ id: DOC_ID }) }
    );
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.error.code).toBe('missing_required_fields');
  });

  it('POST /api/documents/[id]/confirm upserts LC with Bengali beneficiary and logs changed_fields', async () => {
    const rawLc = {
      ...emptyExtractionFor('letter_of_credit'),
      lc_number: 'LC-2026-0457',
      currency: 'USD',
      amount: 110000,
      expiry_date: '2027-01-31',
      beneficiary_name: 'স্যাম্পল গার্মেন্টস লিমিটেড',
    };
    const reviewedLc = { ...rawLc, amount: 120000 };

    const upsertSpy = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        single: vi.fn().mockResolvedValue({ data: { id: LC_ID }, error: null }),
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
                    single: vi.fn().mockResolvedValue({
                      data: { id: DOC_ID, status: 'confirmed' },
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
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    maybeSingle: vi.fn().mockResolvedValue({
                      data: { id: 'ext-1', raw_json: rawLc },
                      error: null,
                    }),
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
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
              }),
            }),
          }),
          upsert: upsertSpy,
        };
      }),
    });

    const res = await confirmPost(
      makeReq(`http://localhost/api/documents/${DOC_ID}/confirm`, 'POST', {
        reviewed_json: reviewedLc,
      }),
      { params: Promise.resolve({ id: DOC_ID }) }
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.changed_fields).toEqual(['amount']);
    expect(json.lc_id).toBe(LC_ID);
    expect(upsertSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        lc_number: 'LC-2026-0457',
        beneficiary_name: 'স্যাম্পল গার্মেন্টস লিমিটেড',
        amount: 120000,
      }),
      { onConflict: 'company_id,lc_number' }
    );
    expect(mocks.writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'document.confirm',
        after: expect.objectContaining({ changed_fields: ['amount'] }),
      })
    );
  });

  it('POST /draft, POST /reopen, GET /signed-url, and DELETE /documents/[id] behave per Section 13', async () => {
    mocks.createClient.mockResolvedValue({
      from: vi.fn((table: string) => {
        if (table === 'documents') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: {
                      id: DOC_ID,
                      doc_type: 'packing_list',
                      status: 'confirmed',
                      storage_path: `${COMPANY.id}/${DOC_ID}/original.pdf`,
                      page_count: 2,
                      shipment_id: null,
                    },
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
            delete: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockResolvedValue({ error: null }),
              }),
            }),
          };
        }
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'ext-1' }, error: null }),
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
      }),
      storage: {
        from: vi.fn().mockReturnValue({
          createSignedUrl: vi.fn().mockResolvedValue({
            data: { signedUrl: 'https://storage.supabase.co/signed-page-1' },
            error: null,
          }),
          remove: vi.fn().mockResolvedValue({ error: null }),
        }),
      },
    });

    const draftRes = await draftPost(
      makeReq(`http://localhost/api/documents/${DOC_ID}/draft`, 'POST', {
        reviewed_json: emptyExtractionFor('packing_list'),
      }),
      { params: Promise.resolve({ id: DOC_ID }) }
    );
    expect(draftRes.status).toBe(200);

    const reopenRes = await reopenPost(
      makeReq(`http://localhost/api/documents/${DOC_ID}/reopen`, 'POST'),
      { params: Promise.resolve({ id: DOC_ID }) }
    );
    expect(reopenRes.status).toBe(200);

    const signedRes = await signedUrlGet(
      makeReq(`http://localhost/api/documents/${DOC_ID}/signed-url?kind=page&n=1`, 'GET'),
      { params: Promise.resolve({ id: DOC_ID }) }
    );
    expect(signedRes.status).toBe(200);
    expect((await signedRes.json()).url).toBe('https://storage.supabase.co/signed-page-1');

    const delRes = await deleteDoc(makeReq(`http://localhost/api/documents/${DOC_ID}`, 'DELETE'), {
      params: Promise.resolve({ id: DOC_ID }),
    });
    expect(delRes.status).toBe(200);
  });

  it('POST /api/documents/[id]/confirm and /draft cancel queued and running processing_jobs via admin client', async () => {
    const jobInStatus = vi.fn().mockResolvedValue({ error: null });
    const jobEqDoc = vi.fn().mockReturnValue({ in: jobInStatus });
    const jobEqCompany = vi.fn().mockReturnValue({ eq: jobEqDoc });
    const jobUpdate = vi.fn().mockReturnValue({ eq: jobEqCompany });

    mocks.createAdminClient.mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'processing_jobs') {
          return { update: jobUpdate };
        }
        return {};
      }),
    });

    const reviewedPl = { ...emptyExtractionFor('packing_list'), total_quantity: 500 };

    mocks.createClient.mockResolvedValue({
      from: vi.fn((table: string) => {
        if (table === 'documents') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: {
                      id: DOC_ID,
                      company_id: COMPANY.id,
                      shipment_id: null,
                      doc_type: 'packing_list',
                      status: 'needs_review',
                    },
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
                      data: { id: DOC_ID, status: 'confirmed' },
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
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    maybeSingle: vi.fn().mockResolvedValue({
                      data: { id: 'ext-1', raw_json: reviewedPl },
                      error: null,
                    }),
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
        return { insert: vi.fn().mockResolvedValue({ error: null }) };
      }),
    });

    const confirmRes = await confirmPost(
      makeReq(`http://localhost/api/documents/${DOC_ID}/confirm`, 'POST', {
        reviewed_json: reviewedPl,
      }),
      { params: Promise.resolve({ id: DOC_ID }) }
    );
    expect(confirmRes.status).toBe(200);

    const draftRes = await draftPost(
      makeReq(`http://localhost/api/documents/${DOC_ID}/draft`, 'POST', {
        reviewed_json: reviewedPl,
      }),
      { params: Promise.resolve({ id: DOC_ID }) }
    );
    expect(draftRes.status).toBe(200);

    expect(mocks.createAdminClient).toHaveBeenCalledTimes(2);
    expect(jobUpdate).toHaveBeenCalledTimes(2);
    expect(jobUpdate).toHaveBeenNthCalledWith(1, {
      status: 'failed',
      last_error: 'superseded_by_review',
    });
    expect(jobUpdate).toHaveBeenNthCalledWith(2, {
      status: 'failed',
      last_error: 'superseded_by_review',
    });
    expect(jobEqCompany).toHaveBeenCalledWith('company_id', COMPANY.id);
    expect(jobEqDoc).toHaveBeenCalledWith('document_id', DOC_ID);
    expect(jobInStatus).toHaveBeenCalledWith('status', ['queued', 'running']);
  });
});
