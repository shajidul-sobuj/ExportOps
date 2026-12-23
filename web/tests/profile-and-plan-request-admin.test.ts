import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  createAdminClient: vi.fn(),
  requireCompanyAuth: vi.fn(),
  getAuthContext: vi.fn(),
  writeAuditLog: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({ createClient: mocks.createClient }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: mocks.createAdminClient }));
vi.mock('@/lib/auth/tenancy', () => ({
  requireCompanyAuth: mocks.requireCompanyAuth,
  getAuthContext: mocks.getAuthContext,
  writeAuditLog: mocks.writeAuditLog,
}));

import { PATCH as patchProfile } from '@/app/api/profile/route';
import { POST as postPlanRequestStatus } from '@/app/api/admin/plan-requests/[id]/route';

const COMPANY_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const REQUEST_ID = '33333333-3333-4333-8333-333333333333';

function json(url: string, method: string, body: unknown) {
  return new NextRequest(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

function authAs(role: 'owner' | 'admin' | 'member') {
  mocks.requireCompanyAuth.mockResolvedValue({
    ok: true,
    ctx: { user: { id: USER_ID, email: 'u@example.com' }, activeCompany: { id: COMPANY_ID, name: 'Co' }, role },
  });
}

/** Records every update() call per table. */
function updatingClient(result: { error: unknown } = { error: null }) {
  const updates: Record<string, unknown[]> = {};
  const client = {
    from: vi.fn((table: string) => ({
      update: vi.fn((patch: unknown) => {
        (updates[table] ??= []).push(patch);
        return { eq: vi.fn().mockResolvedValue(result) };
      }),
    })),
  };
  return { client, updates };
}

describe('PATCH /api/profile', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.writeAuditLog.mockResolvedValue(undefined);
  });

  it('lets any member update their own profile', async () => {
    authAs('member');
    const { client, updates } = updatingClient();
    mocks.createClient.mockResolvedValue(client);

    const res = await patchProfile(json('http://localhost/api/profile', 'PATCH', { full_name: 'Rahima Akter' }));
    expect(res.status).toBe(200);
    expect(updates.profiles).toEqual([{ full_name: 'Rahima Akter' }]);
    expect(updates.companies).toBeUndefined();
  });

  it('forbids members from editing company details', async () => {
    authAs('member');
    const { client, updates } = updatingClient();
    mocks.createClient.mockResolvedValue(client);

    const res = await patchProfile(json('http://localhost/api/profile', 'PATCH', { company_name: 'New Name Ltd' }));
    expect(res.status).toBe(403);
    expect(updates.companies).toBeUndefined();
  });

  it('lets admins update company settings, normalising empty values, and audits it', async () => {
    authAs('admin');
    const { client, updates } = updatingClient();
    mocks.createClient.mockResolvedValue(client);

    const res = await patchProfile(
      json('http://localhost/api/profile', 'PATCH', {
        preferred_locale: 'bn',
        billing_email: '',
        whatsapp_phone: '',
        bin_vat_number: '000123456-0101',
        plan: 'enterprise',
        plan_expires_at: '2099-01-01T00:00:00Z',
      })
    );
    expect(res.status).toBe(200);
    expect(updates.companies).toEqual([
      { preferred_locale: 'bn', billing_email: null, whatsapp_phone: null, bin_vat_number: '000123456-0101' },
    ]);
    expect(mocks.writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'company.update', companyId: COMPANY_ID })
    );
  });

  it('rejects invalid input and invalid JSON', async () => {
    authAs('owner');
    mocks.createClient.mockResolvedValue(updatingClient().client);
    const bad = await patchProfile(json('http://localhost/api/profile', 'PATCH', { billing_email: 'not-an-email' }));
    expect(bad.status).toBe(400);
    const broken = await patchProfile(json('http://localhost/api/profile', 'PATCH', '{oops'));
    expect(broken.status).toBe(400);
  });

  it('returns 500 when the database update fails', async () => {
    authAs('owner');
    mocks.createClient.mockResolvedValue(updatingClient({ error: { message: 'boom' } }).client);
    const res = await patchProfile(json('http://localhost/api/profile', 'PATCH', { phone: '+8801711000000' }));
    expect(res.status).toBe(500);
  });
});

describe('POST /api/admin/plan-requests/[id]', () => {
  const params = (id: string) => ({ params: Promise.resolve({ id }) });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('requires sign-in and platform admin', async () => {
    mocks.getAuthContext.mockResolvedValueOnce(null);
    const anon = await postPlanRequestStatus(
      json(`http://localhost/api/admin/plan-requests/${REQUEST_ID}`, 'POST', { status: 'done' }),
      params(REQUEST_ID)
    );
    expect(anon.status).toBe(401);

    mocks.getAuthContext.mockResolvedValueOnce({ user: { id: USER_ID }, isPlatformAdmin: false });
    const user = await postPlanRequestStatus(
      json(`http://localhost/api/admin/plan-requests/${REQUEST_ID}`, 'POST', { status: 'done' }),
      params(REQUEST_ID)
    );
    expect(user.status).toBe(403);
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
  });

  it('validates the id and status', async () => {
    mocks.getAuthContext.mockResolvedValue({ user: { id: USER_ID }, isPlatformAdmin: true });
    const badId = await postPlanRequestStatus(
      json('http://localhost/api/admin/plan-requests/nope', 'POST', { status: 'done' }),
      params('nope')
    );
    expect(badId.status).toBe(400);
    const badStatus = await postPlanRequestStatus(
      json(`http://localhost/api/admin/plan-requests/${REQUEST_ID}`, 'POST', { status: 'approved' }),
      params(REQUEST_ID)
    );
    expect(badStatus.status).toBe(400);
  });

  it('updates the status and writes an audit entry for the request company', async () => {
    mocks.getAuthContext.mockResolvedValue({ user: { id: USER_ID }, isPlatformAdmin: true });
    const auditInsert = vi.fn().mockResolvedValue({ error: null });
    const update = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({
            data: { id: REQUEST_ID, company_id: COMPANY_ID, status: 'contacted' },
            error: null,
          }),
        }),
      }),
    });
    mocks.createAdminClient.mockReturnValue({
      from: vi.fn((table: string) => (table === 'audit_log' ? { insert: auditInsert } : { update })),
    });

    const res = await postPlanRequestStatus(
      json(`http://localhost/api/admin/plan-requests/${REQUEST_ID}`, 'POST', { status: 'contacted' }),
      params(REQUEST_ID)
    );
    expect(res.status).toBe(200);
    expect(update).toHaveBeenCalledWith({ status: 'contacted' });
    expect(auditInsert).toHaveBeenCalledWith(
      expect.objectContaining({ company_id: COMPANY_ID, action: 'admin.plan_request_status', entity_id: REQUEST_ID })
    );
  });
});
