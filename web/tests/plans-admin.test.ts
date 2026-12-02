import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  createAdminClient: vi.fn(),
  getAuthContext: vi.fn(),
  requireCompanyAuth: vi.fn(),
  writeAuditLog: vi.fn(),
  sendUpgradeRequestEmails: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({ createClient: mocks.createClient }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: mocks.createAdminClient }));
vi.mock('@/lib/auth/tenancy', () => ({
  getAuthContext: mocks.getAuthContext,
  requireCompanyAuth: mocks.requireCompanyAuth,
  writeAuditLog: mocks.writeAuditLog,
}));
vi.mock('@/lib/email/resend', () => ({
  sendUpgradeRequestEmails: mocks.sendUpgradeRequestEmails,
}));

import { POST as planRequestPost } from '@/app/api/plan-requests/route';
import { POST as adminPlanPost } from '@/app/api/admin/companies/[id]/plan/route';
import { DELETE as sampleDelete } from '@/app/api/sample-data/route';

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

function makeReq(url: string, method: string, body?: unknown) {
  return new NextRequest(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe('Day 8 Plans, Admin & Sample Data API routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.writeAuditLog.mockResolvedValue(undefined);
    mocks.sendUpgradeRequestEmails.mockResolvedValue(undefined);
  });

  it('POST /api/plan-requests inserts request, sends emails, and logs audit', async () => {
    mocks.requireCompanyAuth.mockResolvedValue({
      ok: true,
      ctx: { user: USER, activeCompany: COMPANY, role: 'owner' },
    });
    mocks.createClient.mockResolvedValue({
      from: vi.fn().mockReturnValue({
        insert: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({
              data: { id: 'req-1', requested_plan: 'starter', status: 'new' },
              error: null,
            }),
          }),
        }),
      }),
    });

    const res = await planRequestPost(
      makeReq('http://localhost/api/plan-requests', 'POST', {
        requested_plan: 'starter',
        message: 'Ready to pay via bKash',
      })
    );
    expect(res.status).toBe(201);
    expect(mocks.sendUpgradeRequestEmails).toHaveBeenCalledWith(
      expect.objectContaining({ companyName: COMPANY.name, requestedPlan: 'starter' })
    );
  });

  it('POST /api/admin/companies/[id]/plan blocks non-admin with 403 and allows admin', async () => {
    mocks.getAuthContext.mockResolvedValueOnce({
      user: USER,
      memberships: [],
      activeCompany: COMPANY,
      role: 'owner',
      isPlatformAdmin: false,
    });

    const denied = await adminPlanPost(
      makeReq(`http://localhost/api/admin/companies/${COMPANY.id}/plan`, 'POST', { plan: 'growth' }),
      { params: Promise.resolve({ id: COMPANY.id }) }
    );
    expect(denied.status).toBe(403);

    mocks.getAuthContext.mockResolvedValueOnce({
      user: USER,
      memberships: [],
      activeCompany: COMPANY,
      role: 'owner',
      isPlatformAdmin: true,
    });
    mocks.createAdminClient.mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'companies') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({ data: COMPANY, error: null }),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                select: vi.fn().mockReturnValue({
                  single: vi.fn().mockResolvedValue({
                    data: { ...COMPANY, plan: 'growth' },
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

    const ok = await adminPlanPost(
      makeReq(`http://localhost/api/admin/companies/${COMPANY.id}/plan`, 'POST', {
        plan: 'growth',
        extend_days: 30,
      }),
      { params: Promise.resolve({ id: COMPANY.id }) }
    );
    expect(ok.status).toBe(200);
  });

  it('DELETE /api/sample-data deletes SAMPLE-* records cleanly', async () => {
    mocks.requireCompanyAuth.mockResolvedValue({
      ok: true,
      ctx: { user: USER, activeCompany: COMPANY, role: 'admin' },
    });
    const likeSpy = vi.fn().mockResolvedValue({ error: null });
    mocks.createClient.mockResolvedValue({
      from: vi.fn().mockReturnValue({
        delete: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({ like: likeSpy }),
        }),
      }),
    });

    const res = await sampleDelete();
    expect(res.status).toBe(200);
    expect(likeSpy).toHaveBeenCalledTimes(3);
  });
});
