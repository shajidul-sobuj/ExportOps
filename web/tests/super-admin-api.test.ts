import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getAuthContext: vi.fn(),
  createAdminClient: vi.fn(),
  triggerWorkerExtract: vi.fn(),
  runDailyCron: vi.fn(),
}));

vi.mock('@/lib/auth/tenancy', () => ({
  getAuthContext: mocks.getAuthContext,
}));

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: mocks.createAdminClient,
}));

vi.mock('@/lib/worker/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/worker/client')>();
  return {
    ...actual,
    triggerWorkerExtract: mocks.triggerWorkerExtract,
  };
});

vi.mock('@/app/api/cron/daily/route', () => ({
  GET: mocks.runDailyCron,
}));

import { POST as postInvoiceStatus } from '@/app/api/admin/invoices/[id]/status/route';
import { POST as postDocRetry } from '@/app/api/admin/documents/[id]/retry/route';
import { POST as postCronTrigger } from '@/app/api/admin/cron/trigger/route';
import { POST as postCreateCompanyAdmin } from '@/app/api/admin/companies/route';
import {
  PATCH as patchCompanyAdmin,
  DELETE as deleteCompanyAdmin,
} from '@/app/api/admin/companies/[id]/route';
import {
  PATCH as patchUserAdmin,
  DELETE as deleteUserAdmin,
} from '@/app/api/admin/users/[id]/route';
import { PATCH as patchShipmentAdmin } from '@/app/api/admin/shipments/[id]/route';

const ADMIN_CTX = {
  user: { id: '00000000-0000-4000-8000-000000000001', email: 'founder@exportops.app' },
  isPlatformAdmin: true,
};

const MEMBER_CTX = {
  user: { id: '00000000-0000-4000-8000-000000000002', email: 'ops@factory.bd' },
  isPlatformAdmin: false,
};

const VALID_ID = '11111111-1111-4111-8111-111111111111';
const COMPANY_ID = '22222222-2222-4222-8222-222222222222';

describe('Super Admin Control Portal APIs', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv, CRON_SECRET: 'test-cron-secret' };
    mocks.getAuthContext.mockResolvedValue(ADMIN_CTX);
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('blocks non-admin users with 403 across all Super Admin routes', async () => {
    mocks.getAuthContext.mockResolvedValue(MEMBER_CTX);

    const invRes = await postInvoiceStatus(
      new NextRequest('http://localhost/api/admin/invoices/' + VALID_ID + '/status', {
        method: 'POST',
        body: JSON.stringify({ status: 'paid' }),
      }),
      { params: Promise.resolve({ id: VALID_ID }) }
    );
    expect(invRes.status).toBe(403);

    const retryRes = await postDocRetry(
      new NextRequest('http://localhost/api/admin/documents/' + VALID_ID + '/retry', {
        method: 'POST',
      }),
      { params: Promise.resolve({ id: VALID_ID }) }
    );
    expect(retryRes.status).toBe(403);

    const cronRes = await postCronTrigger(
      new NextRequest('http://localhost/api/admin/cron/trigger', { method: 'POST' })
    );
    expect(cronRes.status).toBe(403);
  });

  it('POST /api/admin/invoices/[id]/status marks invoice paid and auto-upgrades company plan', async () => {
    const auditInsert = vi.fn().mockResolvedValue({ error: null });
    const companyUpdate = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({
            data: { id: COMPANY_ID, plan: 'starter', plan_expires_at: '2027-01-10T00:00:00Z' },
            error: null,
          }),
        }),
      }),
    });

    mocks.createAdminClient.mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'billing_invoices') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: {
                    id: VALID_ID,
                    company_id: COMPANY_ID,
                    invoice_number: 'EO-INV-202612-001',
                    plan: 'starter',
                    status: 'pending',
                  },
                }),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                select: vi.fn().mockReturnValue({
                  single: vi.fn().mockResolvedValue({
                    data: { id: VALID_ID, status: 'paid', paid_at: '2026-12-10T09:30:00Z' },
                    error: null,
                  }),
                }),
              }),
            }),
          };
        }
        if (table === 'companies') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { id: COMPANY_ID, plan: 'pilot', plan_expires_at: null },
                }),
              }),
            }),
            update: companyUpdate,
          };
        }
        if (table === 'audit_log') return { insert: auditInsert };
        return { insert: vi.fn().mockResolvedValue({ error: null }) };
      }),
    });

    const res = await postInvoiceStatus(
      new NextRequest(`http://localhost/api/admin/invoices/${VALID_ID}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'paid', auto_upgrade: true, extend_days: 30 }),
      }),
      { params: Promise.resolve({ id: VALID_ID }) }
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.invoice.status).toBe('paid');
    expect(json.company.plan).toBe('starter');
    expect(companyUpdate).toHaveBeenCalledTimes(1);
    expect(auditInsert).toHaveBeenCalledTimes(1);
  });

  it('POST /api/admin/invoices/[id]/status rejects 409 when another paid invoice reuses payment_method + lower(trim(payment_reference))', async () => {
    const OTHER_INV_ID = '33333333-3333-4333-8333-333333333333';
    const invoiceUpdate = vi.fn();
    const companyUpdate = vi.fn();
    const auditInsert = vi.fn();
    let selectCall = 0;

    mocks.createAdminClient.mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'billing_invoices') {
          return {
            select: vi.fn(() => {
              selectCall += 1;
              if (selectCall === 1) {
                return {
                  eq: vi.fn().mockReturnValue({
                    maybeSingle: vi.fn().mockResolvedValue({
                      data: {
                        id: VALID_ID,
                        company_id: COMPANY_ID,
                        invoice_number: 'EO-INV-202612-002',
                        plan: 'starter',
                        status: 'pending',
                        payment_method: 'bkash',
                        payment_reference: '  BKS-849201  ',
                      },
                    }),
                  }),
                };
              }
              return {
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    neq: vi.fn().mockReturnValue({
                      not: vi.fn().mockReturnValue({
                        ilike: vi.fn().mockResolvedValue({
                          data: [
                            {
                              id: OTHER_INV_ID,
                              invoice_number: 'EO-INV-202612-001',
                              payment_reference: 'bks-849201',
                            },
                          ],
                          error: null,
                        }),
                      }),
                    }),
                  }),
                }),
              };
            }),
            update: invoiceUpdate,
          };
        }
        if (table === 'companies') return { update: companyUpdate };
        if (table === 'audit_log') return { insert: auditInsert };
        return { insert: vi.fn().mockResolvedValue({ error: null }) };
      }),
    });

    const res = await postInvoiceStatus(
      new NextRequest(`http://localhost/api/admin/invoices/${VALID_ID}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'paid', auto_upgrade: true, extend_days: 30 }),
      }),
      { params: Promise.resolve({ id: VALID_ID }) }
    );
    const json = await res.json();

    expect(res.status).toBe(409);
    expect(json.error?.code).toBe('duplicate_payment_reference');
    expect(invoiceUpdate).not.toHaveBeenCalled();
    expect(companyUpdate).not.toHaveBeenCalled();
    expect(auditInsert).not.toHaveBeenCalled();
  });

  it('POST /api/admin/invoices/[id]/status allows marking paid when ilike returns only a non-exact reference match', async () => {
    const OTHER_INV_ID = '33333333-3333-4333-8333-333333333333';
    let selectCall = 0;

    mocks.createAdminClient.mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'billing_invoices') {
          return {
            select: vi.fn(() => {
              selectCall += 1;
              if (selectCall === 1) {
                return {
                  eq: vi.fn().mockReturnValue({
                    maybeSingle: vi.fn().mockResolvedValue({
                      data: {
                        id: VALID_ID,
                        company_id: COMPANY_ID,
                        invoice_number: 'EO-INV-202612-003',
                        plan: 'starter',
                        status: 'pending',
                        payment_method: 'bank_transfer',
                        payment_reference: 'EFT-991',
                      },
                    }),
                  }),
                };
              }
              return {
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    neq: vi.fn().mockReturnValue({
                      not: vi.fn().mockReturnValue({
                        ilike: vi.fn().mockResolvedValue({
                          data: [
                            {
                              id: OTHER_INV_ID,
                              invoice_number: 'EO-INV-202612-001',
                              payment_reference: 'EFT-9910',
                            },
                          ],
                          error: null,
                        }),
                      }),
                    }),
                  }),
                }),
              };
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                select: vi.fn().mockReturnValue({
                  single: vi.fn().mockResolvedValue({
                    data: { id: VALID_ID, status: 'paid', paid_at: '2026-12-10T09:30:00Z' },
                    error: null,
                  }),
                }),
              }),
            }),
          };
        }
        if (table === 'companies') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { id: COMPANY_ID, plan: 'pilot', plan_expires_at: null },
                }),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                select: vi.fn().mockReturnValue({
                  single: vi.fn().mockResolvedValue({
                    data: { id: COMPANY_ID, plan: 'starter', plan_expires_at: '2027-01-10T00:00:00Z' },
                    error: null,
                  }),
                }),
              }),
            }),
          };
        }
        return { insert: vi.fn().mockResolvedValue({ error: null }) };
      }),
    });

    const res = await postInvoiceStatus(
      new NextRequest(`http://localhost/api/admin/invoices/${VALID_ID}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'paid', auto_upgrade: true, extend_days: 30 }),
      }),
      { params: Promise.resolve({ id: VALID_ID }) }
    );

    expect(res.status).toBe(200);
  });

  it('POST /api/admin/documents/[id]/retry re-queues failed doc and triggers worker', async () => {
    mocks.triggerWorkerExtract.mockResolvedValue({ ok: true, status: 202 });
    const auditInsert = vi.fn().mockResolvedValue({ error: null });

    mocks.createAdminClient.mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'documents') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: {
                    id: VALID_ID,
                    company_id: COMPANY_ID,
                    original_filename: 'INV-05.jpg',
                    status: 'failed',
                    error_message: 'timeout',
                  },
                }),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                select: vi.fn().mockReturnValue({
                  single: vi.fn().mockResolvedValue({
                    data: {
                      id: VALID_ID,
                      company_id: COMPANY_ID,
                      original_filename: 'INV-05.jpg',
                      status: 'queued',
                    },
                    error: null,
                  }),
                }),
              }),
            }),
          };
        }
        if (table === 'audit_log') return { insert: auditInsert };
        return { insert: vi.fn().mockResolvedValue({ error: null }) };
      }),
    });

    const res = await postDocRetry(
      new NextRequest(`http://localhost/api/admin/documents/${VALID_ID}/retry`, { method: 'POST' }),
      { params: Promise.resolve({ id: VALID_ID }) }
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.document.status).toBe('queued');
    expect(mocks.triggerWorkerExtract).toHaveBeenCalledWith(VALID_ID, COMPANY_ID);
    expect(auditInsert).toHaveBeenCalledTimes(1);
  });

  it('POST /api/admin/cron/trigger executes daily cron server-side with CRON_SECRET', async () => {
    mocks.runDailyCron.mockResolvedValue(
      new Response(JSON.stringify({ ok: true, companies_processed: 3 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const res = await postCronTrigger(
      new NextRequest('http://localhost/api/admin/cron/trigger', { method: 'POST' })
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.ok).toBe(true);
    expect(json.companies_processed).toBe(3);
    const forwardedReq = mocks.runDailyCron.mock.calls[0]?.[0] as Request;
    expect(forwardedReq.headers.get('Authorization')).toBe('Bearer test-cron-secret');
  });

  it('POST /api/admin/cron/trigger returns 503 if CRON_SECRET is unset', async () => {
    delete process.env.CRON_SECRET;
    const res = await postCronTrigger(
      new NextRequest('http://localhost/api/admin/cron/trigger', { method: 'POST' })
    );
    expect(res.status).toBe(503);
  });

  it('DELETE /api/admin/companies/[id] deletes test sandbox company and cleans storage', async () => {
    let purged = false;
    const removeStorage = vi.fn(async () => {
      purged = true;
      return { error: null };
    });
    const deleteRow = vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({ error: null }),
    });

    mocks.createAdminClient.mockReturnValue({
      storage: {
        from: vi.fn().mockReturnValue({
          remove: removeStorage,
          list: vi.fn(async (prefix: string) => ({
            data: purged
              ? []
              : prefix === COMPANY_ID
                ? [{ name: 'doc1', id: null }]
                : prefix === `${COMPANY_ID}/doc1`
                  ? [{ name: 'original.pdf', id: 'obj-1' }]
                  : [],
            error: null,
          })),
        }),
      },
      from: vi.fn((table: string) => {
        if (table === 'companies') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { id: COMPANY_ID, name: 'Admin Test Factory' },
                }),
              }),
            }),
            delete: deleteRow,
          };
        }
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({
              data: [{ storage_path: `${COMPANY_ID}/doc1/original.pdf` }],
            }),
          }),
        };
      }),
    });

    const res = await deleteCompanyAdmin(
      new NextRequest(`http://localhost/api/admin/companies/${COMPANY_ID}`, { method: 'DELETE' }),
      { params: Promise.resolve({ id: COMPANY_ID }) }
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.deleted).toBe(true);
    expect(removeStorage).toHaveBeenCalledWith([`${COMPANY_ID}/doc1/original.pdf`]);
    expect(deleteRow).toHaveBeenCalledTimes(1);
  });

  it('POST /api/admin/companies provisions a company and attaches matching owner email', async () => {
    const membershipUpsert = vi.fn().mockResolvedValue({ error: null });
    const auditInsert = vi.fn().mockResolvedValue({ error: null });

    mocks.createAdminClient.mockReturnValue({
      auth: {
        admin: {
          listUsers: vi.fn().mockResolvedValue({
            data: { users: [{ id: VALID_ID, email: 'owner@factory.bd' }] },
          }),
        },
      },
      from: vi.fn((table: string) => {
        if (table === 'companies') {
          return {
            insert: vi.fn().mockReturnValue({
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({
                  data: { id: COMPANY_ID, name: 'Dhaka Knit Ltd', plan: 'starter' },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === 'memberships') return { upsert: membershipUpsert };
        if (table === 'audit_log') return { insert: auditInsert };
        return { insert: vi.fn().mockResolvedValue({ error: null }) };
      }),
    });

    const res = await postCreateCompanyAdmin(
      new NextRequest('http://localhost/api/admin/companies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Dhaka Knit Ltd',
          plan: 'starter',
          country: 'bd',
          owner_email: 'owner@factory.bd',
        }),
      })
    );
    const json = await res.json();

    expect(res.status).toBe(201);
    expect(json.company.name).toBe('Dhaka Knit Ltd');
    expect(json.attached_owner).toBe(true);
    expect(membershipUpsert).toHaveBeenCalledWith({
      company_id: COMPANY_ID,
      user_id: VALID_ID,
      role: 'owner',
    });
    expect(auditInsert).toHaveBeenCalledTimes(1);
  });

  it('PATCH /api/admin/companies/[id] updates company details and logs audit event', async () => {
    const auditInsert = vi.fn().mockResolvedValue({ error: null });

    mocks.createAdminClient.mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'companies') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { id: COMPANY_ID, name: 'Old Co', plan: 'pilot' },
                }),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                select: vi.fn().mockReturnValue({
                  single: vi.fn().mockResolvedValue({
                    data: {
                      id: COMPANY_ID,
                      name: 'New Knitwear Ltd',
                      plan: 'growth',
                      preferred_locale: 'bn',
                    },
                    error: null,
                  }),
                }),
              }),
            }),
          };
        }
        if (table === 'audit_log') return { insert: auditInsert };
        return { insert: vi.fn().mockResolvedValue({ error: null }) };
      }),
    });

    const res = await patchCompanyAdmin(
      new NextRequest(`http://localhost/api/admin/companies/${COMPANY_ID}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'New Knitwear Ltd',
          plan: 'growth',
          preferred_locale: 'bn',
          whatsapp_alerts_enabled: true,
        }),
      }),
      { params: Promise.resolve({ id: COMPANY_ID }) }
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.company.name).toBe('New Knitwear Ltd');
    expect(json.company.preferred_locale).toBe('bn');
    expect(auditInsert).toHaveBeenCalledTimes(1);
  });

  it('PATCH & DELETE /api/admin/users/[id] enforce self-protection and support access control', async () => {
    const selfId = ADMIN_CTX.user.id;
    mocks.createAdminClient.mockReturnValue({
      auth: {
        admin: {
          getUserById: vi.fn().mockResolvedValue({
            data: { user: { id: selfId, email: ADMIN_CTX.user.email, user_metadata: {} } },
            error: null,
          }),
        },
      },
    });

    const selfSuspendRes = await patchUserAdmin(
      new NextRequest(`http://localhost/api/admin/users/${selfId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ suspended: true }),
      }),
      { params: Promise.resolve({ id: selfId }) }
    );
    expect(selfSuspendRes.status).toBe(400);

    const selfDeleteRes = await deleteUserAdmin(
      new NextRequest(`http://localhost/api/admin/users/${selfId}`, { method: 'DELETE' }),
      { params: Promise.resolve({ id: selfId }) }
    );
    expect(selfDeleteRes.status).toBe(400);

    // Valid target user: role upsert + recovery link + email verify
    const updateUserById = vi.fn().mockResolvedValue({ error: null });
    const generateLink = vi.fn().mockResolvedValue({
      data: { properties: { action_link: 'https://exportops-extokened.vercel.app/reset?token=abc' } },
      error: null,
    });
    const membershipUpsert = vi.fn().mockResolvedValue({ error: null });
    const auditInsert = vi.fn().mockResolvedValue({ error: null });

    mocks.createAdminClient.mockReturnValue({
      auth: {
        admin: {
          getUserById: vi.fn().mockResolvedValue({
            data: { user: { id: VALID_ID, email: 'ops@factory.bd', user_metadata: {} } },
            error: null,
          }),
          updateUserById,
          generateLink,
          deleteUser: vi.fn().mockResolvedValue({ error: null }),
        },
      },
      from: vi.fn((table: string) => {
        if (table === 'profiles') {
          return {
            upsert: vi.fn().mockResolvedValue({ error: null }),
            delete: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) }),
          };
        }
        if (table === 'memberships') {
          return {
            upsert: membershipUpsert,
            delete: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) }),
          };
        }
        if (table === 'audit_log') return { insert: auditInsert };
        return { insert: vi.fn().mockResolvedValue({ error: null }) };
      }),
    });

    const patchRes = await patchUserAdmin(
      new NextRequest(`http://localhost/api/admin/users/${VALID_ID}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: 'Karim Uddin',
          confirm_email: true,
          generate_recovery_link: true,
          membership_action: { type: 'upsert', company_id: COMPANY_ID, role: 'admin' },
        }),
      }),
      { params: Promise.resolve({ id: VALID_ID }) }
    );
    const patchJson = await patchRes.json();

    expect(patchRes.status).toBe(200);
    expect(patchJson.recovery_link).toBe('https://exportops-extokened.vercel.app/reset?token=abc');
    expect(updateUserById).toHaveBeenCalledTimes(1);
    expect(membershipUpsert).toHaveBeenCalledTimes(1);
    expect(auditInsert).toHaveBeenCalledTimes(1);

    const delRes = await deleteUserAdmin(
      new NextRequest(`http://localhost/api/admin/users/${VALID_ID}`, { method: 'DELETE' }),
      { params: Promise.resolve({ id: VALID_ID }) }
    );
    expect(delRes.status).toBe(200);
  });

  it('PATCH /api/admin/shipments/[id] overrides shipment status and logs audit trail', async () => {
    const auditInsert = vi.fn().mockResolvedValue({ error: null });
    mocks.createAdminClient.mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'shipments') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { id: VALID_ID, company_id: COMPANY_ID, reference: 'EXP-99', status: 'draft' },
                }),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                select: vi.fn().mockReturnValue({
                  single: vi.fn().mockResolvedValue({
                    data: { id: VALID_ID, reference: 'EXP-99', status: 'shipped' },
                    error: null,
                  }),
                }),
              }),
            }),
          };
        }
        if (table === 'audit_log') return { insert: auditInsert };
        return { insert: vi.fn().mockResolvedValue({ error: null }) };
      }),
    });

    const res = await patchShipmentAdmin(
      new NextRequest(`http://localhost/api/admin/shipments/${VALID_ID}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'shipped' }),
      }),
      { params: Promise.resolve({ id: VALID_ID }) }
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.shipment.status).toBe('shipped');
    expect(auditInsert).toHaveBeenCalledTimes(1);
  });

  it('PATCH /api/admin/shipments/[id] validates UD qty before updating status and restores status on UD sync failure', async () => {
    const LC_ID = '55555555-5555-4555-8555-555555555555';
    const BOND_ID = '66666666-6666-4666-8666-666666666666';

    // 1) Rejects computed UD quantity >= 1e15 before updating status
    const shipUpdateBlocked = vi.fn();
    mocks.createAdminClient.mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'shipments') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { id: VALID_ID, company_id: COMPANY_ID, reference: 'EXP-99', status: 'ready_to_ship', lc_id: LC_ID },
                }),
              }),
            }),
            update: shipUpdateBlocked,
          };
        }
        if (table === 'documents') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    order: vi.fn().mockResolvedValue({ data: [{ id: 'doc-pl', doc_type: 'packing_list' }] }),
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
                    data: [{ document_id: 'doc-pl', reviewed_json: { net_weight_kg: 1e15 } }],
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
                      data: [{ id: BOND_ID, reference_no: 'UD-99', unit: 'KG', allowed_qty: 1000, lc_id: LC_ID }],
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

    const badQtyRes = await patchShipmentAdmin(
      new NextRequest(`http://localhost/api/admin/shipments/${VALID_ID}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'shipped' }),
      }),
      { params: Promise.resolve({ id: VALID_ID }) }
    );
    expect(badQtyRes.status).toBe(400);
    expect((await badQtyRes.json()).error?.code).toBe('invalid_ud_quantity');
    expect(shipUpdateBlocked).not.toHaveBeenCalled();

    // 2) Restores previous status via admin client before returning 500 when UD sync RPC fails
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const updatePayloads: Array<Record<string, unknown>> = [];
    mocks.createAdminClient.mockReturnValue({
      rpc: vi.fn().mockResolvedValue({ data: null, error: { message: 'rpc failed' } }),
      from: vi.fn((table: string) => {
        if (table === 'shipments') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { id: VALID_ID, company_id: COMPANY_ID, reference: 'EXP-99', status: 'shipped', lc_id: LC_ID },
                }),
              }),
            }),
            update: vi.fn((payload: Record<string, unknown>) => {
              updatePayloads.push(payload);
              return {
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockResolvedValue({ error: null }),
                  select: vi.fn().mockReturnValue({
                    single: vi.fn().mockResolvedValue({
                      data: { id: VALID_ID, company_id: COMPANY_ID, reference: 'EXP-99', status: 'in_progress', lc_id: LC_ID },
                      error: null,
                    }),
                  }),
                }),
              };
            }),
          };
        }
        if (table === 'audit_log') return { insert: vi.fn().mockResolvedValue({ error: null }) };
        return {};
      }),
    });

    const failRes = await patchShipmentAdmin(
      new NextRequest(`http://localhost/api/admin/shipments/${VALID_ID}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'in_progress' }),
      }),
      { params: Promise.resolve({ id: VALID_ID }) }
    );
    expect(failRes.status).toBe(500);
    expect((await failRes.json()).error?.code).toBe('ud_utilization_failed');
    expect(updatePayloads).toEqual([{ status: 'in_progress' }, { status: 'shipped' }]);
    errSpy.mockRestore();
  });

  it('POST /api/admin/documents/[id]/retry reverts to failed and returns 502 if worker fails', async () => {
    mocks.triggerWorkerExtract.mockResolvedValue({ ok: false, status: 503 });
    const updateCalls: Array<Record<string, unknown>> = [];

    mocks.createAdminClient.mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'documents') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: {
                    id: VALID_ID,
                    company_id: COMPANY_ID,
                    original_filename: 'INV-05.jpg',
                    status: 'failed',
                    error_message: 'timeout',
                  },
                }),
              }),
            }),
            update: vi.fn((payload: Record<string, unknown>) => {
              updateCalls.push(payload);
              return {
                eq: vi.fn().mockReturnValue({
                  select: vi.fn().mockReturnValue({
                    single: vi.fn().mockResolvedValue({
                      data: { id: VALID_ID, status: 'queued' },
                      error: null,
                    }),
                  }),
                }),
              };
            }),
          };
        }
        return { insert: vi.fn().mockResolvedValue({ error: null }) };
      }),
    });

    const res = await postDocRetry(
      new NextRequest(`http://localhost/api/admin/documents/${VALID_ID}/retry`, { method: 'POST' }),
      { params: Promise.resolve({ id: VALID_ID }) }
    );

    expect(res.status).toBe(502);
    expect(updateCalls.some((c) => c.status === 'queued' && typeof c.queued_at === 'string')).toBe(true);
    expect(updateCalls.some((c) => c.status === 'failed')).toBe(true);
  });

  it('PATCH /api/admin/companies/[id] rejects invalid plan_expires_at and empty patches with 400', async () => {
    mocks.createAdminClient.mockReturnValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            maybeSingle: vi.fn().mockResolvedValue({
              data: { id: COMPANY_ID, name: 'Test Co', plan: 'pilot' },
            }),
          }),
        }),
      }),
    });

    const badDateRes = await patchCompanyAdmin(
      new NextRequest(`http://localhost/api/admin/companies/${COMPANY_ID}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan_expires_at: 'not-a-date' }),
      }),
      { params: Promise.resolve({ id: COMPANY_ID }) }
    );
    expect(badDateRes.status).toBe(400);

    const emptyRes = await patchCompanyAdmin(
      new NextRequest(`http://localhost/api/admin/companies/${COMPANY_ID}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      }),
      { params: Promise.resolve({ id: COMPANY_ID }) }
    );
    expect(emptyRes.status).toBe(400);
  });
});
