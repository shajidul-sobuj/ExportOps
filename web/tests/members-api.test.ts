import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { apiError } from '@/lib/api/response';

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  isSupabaseServerConfigured: vi.fn(),
  getAuthContext: vi.fn(),
  requireCompanyAuth: vi.fn(),
  writeAuditLog: vi.fn(),
  sendInviteEmail: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({
  createClient: mocks.createClient,
  isSupabaseServerConfigured: mocks.isSupabaseServerConfigured,
}));

vi.mock('@/lib/auth/tenancy', () => ({
  getAuthContext: mocks.getAuthContext,
  requireCompanyAuth: mocks.requireCompanyAuth,
  writeAuditLog: mocks.writeAuditLog,
  activeCompanyCookieOptions: () => ({ httpOnly: true, path: '/' }),
}));

vi.mock('@/lib/email/resend', () => ({
  sendInviteEmail: mocks.sendInviteEmail,
}));

import { POST as createCompanyPost } from '@/app/api/company/route';
import { POST as switchCompanyPost } from '@/app/api/company/active/route';
import { POST as acceptInvitePost } from '@/app/api/invites/accept/route';
import { GET as membersGet } from '@/app/api/members/route';
import { POST as inviteMemberPost } from '@/app/api/members/invite/route';
import { DELETE as inviteRevokeDelete } from '@/app/api/members/invites/[id]/route';
import { PATCH as memberPatch, DELETE as memberDelete } from '@/app/api/members/[user_id]/route';

const COMPANY_A = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Alpha Garments Ltd',
  legal_name: null,
  country: 'BD',
  plan: 'pilot' as const,
  plan_expires_at: '2027-01-15T00:00:00Z',
  created_at: '2026-12-01T00:00:00Z',
};

const USER_OWNER = {
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  email: 'owner@alpha.bd',
  user_metadata: { full_name: 'Rafiq' },
};

const USER_MEMBER_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

function makeJsonReq(url: string, method: string, body?: unknown) {
  return new NextRequest(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe('Day 1 Auth, Company, Invite & Members API routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isSupabaseServerConfigured.mockReturnValue(true);
    mocks.writeAuditLog.mockResolvedValue(undefined);
    mocks.sendInviteEmail.mockResolvedValue({ sent: true });
  });

  it('POST /api/company creates company via RPC and sets active_company cookie', async () => {
    const eqMock = vi.fn().mockResolvedValue({ error: null });
    const updateMock = vi.fn().mockReturnValue({ eq: eqMock });
    mocks.createClient.mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: USER_OWNER }, error: null }) },
      rpc: vi.fn().mockResolvedValue({ data: COMPANY_A.id, error: null }),
      from: vi.fn().mockReturnValue({ update: updateMock }),
    });

    const res = await createCompanyPost(
      makeJsonReq('http://localhost/api/company', 'POST', {
        name: 'Alpha Garments Ltd',
        legal_name: 'Alpha Garments Limited',
        plan: 'enterprise',
        plan_expires_at: '2099-01-01T00:00:00Z',
      })
    );
    const json = await res.json();

    expect(res.status).toBe(201);
    expect(json.company_id).toBe(COMPANY_A.id);
    expect(res.cookies.get('active_company')?.value).toBe(COMPANY_A.id);
    expect(updateMock).toHaveBeenCalledWith({ legal_name: 'Alpha Garments Limited' });
  });

  it('POST /api/company/active rejects non-member company with 403', async () => {
    mocks.getAuthContext.mockResolvedValue({
      user: USER_OWNER,
      memberships: [{ company_id: COMPANY_A.id, role: 'owner', company: COMPANY_A }],
      activeCompany: COMPANY_A,
      role: 'owner',
      isPlatformAdmin: false,
    });

    const res = await switchCompanyPost(
      makeJsonReq('http://localhost/api/company/active', 'POST', {
        company_id: '22222222-2222-4222-8222-222222222222',
      })
    );
    expect(res.status).toBe(403);
  });

  it('POST /api/invites/accept calls accept_invite RPC, writes audit_log, and sets cookie', async () => {
    mocks.createClient.mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: USER_OWNER }, error: null }) },
      rpc: vi.fn().mockResolvedValue({ data: COMPANY_A.id, error: null }),
    });

    const res = await acceptInvitePost(
      makeJsonReq('http://localhost/api/invites/accept', 'POST', {
        token: 'abcdef1234567890abcdef',
      })
    );
    expect(res.status).toBe(200);
    expect(res.cookies.get('active_company')?.value).toBe(COMPANY_A.id);
    expect(mocks.writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'member.invite_accepted', companyId: COMPANY_A.id })
    );
  });

  it('POST /api/invites/accept returns 403 invite_email_mismatch when signed in with another email (S5)', async () => {
    mocks.createClient.mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: USER_OWNER }, error: null }) },
      rpc: vi.fn().mockResolvedValue({
        data: null,
        error: { code: '42501', message: 'this invite was sent to a different email address' },
      }),
    });

    const res = await acceptInvitePost(
      makeJsonReq('http://localhost/api/invites/accept', 'POST', { token: 'abcdef1234567890abcdef' })
    );
    expect(res.status).toBe(403);
    expect((await res.json()).error?.code ?? '').toBe('invite_email_mismatch');
    expect(mocks.writeAuditLog).not.toHaveBeenCalled();
  });

  it('GET /api/members hides pending invites for non-admin members', async () => {
    mocks.requireCompanyAuth.mockResolvedValue({
      ok: true,
      ctx: { user: USER_OWNER, activeCompany: COMPANY_A, role: 'member' },
    });

    const orderMock = vi.fn().mockResolvedValue({
      data: [{ user_id: USER_OWNER.id, role: 'member', created_at: '2026-12-01T00:00:00Z' }],
      error: null,
    });
    const eqMock = vi.fn().mockReturnValue({ order: orderMock });
    mocks.createClient.mockResolvedValue({
      from: vi.fn().mockReturnValue({ select: vi.fn().mockReturnValue({ eq: eqMock }) }),
    });

    const res = await membersGet();
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.members).toHaveLength(1);
    expect(json.invites).toEqual([]);
    expect(json.seats).toEqual({ used: 1, limit: 3, plan: 'pilot' });
  });

  it('POST /api/members/invite blocks invites over plan seat limit with 403', async () => {
    mocks.requireCompanyAuth.mockResolvedValue({
      ok: true,
      ctx: { user: USER_OWNER, activeCompany: COMPANY_A, role: 'owner' },
    });

    mocks.createClient.mockResolvedValue({
      from: vi.fn((table: string) => {
        if (table === 'memberships') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockResolvedValue({ count: 2, error: null }),
            }),
          };
        }
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              is: vi.fn().mockReturnValue({
                gt: vi.fn().mockResolvedValue({ count: 1, error: null }),
              }),
            }),
          }),
        };
      }),
    });

    const res = await inviteMemberPost(
      makeJsonReq('http://localhost/api/members/invite', 'POST', {
        email: 'fourth@alpha.bd',
        role: 'member',
      })
    );
    const json = await res.json();

    expect(res.status).toBe(403);
    expect(json.error.code).toBe('plan_limit');
  });

  it('POST /api/members/invite creates invite, sends email, and logs audit event', async () => {
    mocks.requireCompanyAuth.mockResolvedValue({
      ok: true,
      ctx: { user: USER_OWNER, activeCompany: COMPANY_A, role: 'admin' },
    });

    const insertedInvite = {
      id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      email: 'newbie@alpha.bd',
      role: 'member',
      token: 'secret-token-123456',
      expires_at: '2026-12-09T00:00:00Z',
      created_at: '2026-12-02T00:00:00Z',
    };

    mocks.createClient.mockResolvedValue({
      from: vi.fn((table: string) => {
        if (table === 'memberships') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockResolvedValue({ count: 1, error: null }),
            }),
          };
        }
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              is: vi.fn().mockReturnValue({
                gt: vi.fn().mockResolvedValue({ count: 0, error: null }),
              }),
            }),
          }),
          insert: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: insertedInvite, error: null }),
            }),
          }),
        };
      }),
    });

    const res = await inviteMemberPost(
      makeJsonReq('http://localhost/api/members/invite', 'POST', {
        email: 'NEWBIE@alpha.bd',
        role: 'member',
      })
    );
    const json = await res.json();

    expect(res.status).toBe(201);
    expect(json.invite.email).toBe('newbie@alpha.bd');
    expect(json.invite.token).toBeUndefined();
    expect(json.invite.invite_url).toBe('/invite/secret-token-123456');
    expect(mocks.sendInviteEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'newbie@alpha.bd', token: 'secret-token-123456' })
    );
    expect(mocks.writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'member.invite', entityId: insertedInvite.id })
    );
  });

  it('PATCH /api/members/[user_id] enforces owner-only and prevents demoting last owner', async () => {
    mocks.requireCompanyAuth.mockResolvedValueOnce({
      ok: false,
      response: apiError(403, 'forbidden', 'Owners only'),
    });

    const forbiddenRes = await memberPatch(
      makeJsonReq(`http://localhost/api/members/${USER_MEMBER_ID}`, 'PATCH', { role: 'admin' }),
      { params: Promise.resolve({ user_id: USER_MEMBER_ID }) }
    );
    expect(forbiddenRes.status).toBe(403);

    mocks.requireCompanyAuth.mockResolvedValueOnce({
      ok: true,
      ctx: { user: USER_OWNER, activeCompany: COMPANY_A, role: 'owner' },
    });

    mocks.createClient.mockResolvedValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn((cols: string, opts?: { count?: string }) => {
          if (opts?.count === 'exact') {
            return {
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockResolvedValue({ count: 1, error: null }),
              }),
            };
          }
          return {
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { user_id: USER_OWNER.id, role: 'owner' },
                  error: null,
                }),
              }),
            }),
          };
        }),
      }),
    });

    const lastOwnerRes = await memberPatch(
      makeJsonReq(`http://localhost/api/members/${USER_OWNER.id}`, 'PATCH', { role: 'admin' }),
      { params: Promise.resolve({ user_id: USER_OWNER.id }) }
    );
    expect(lastOwnerRes.status).toBe(409);
  });

  it('DELETE /api/members/[user_id] forbids regular member from removing another member', async () => {
    mocks.requireCompanyAuth.mockResolvedValue({
      ok: true,
      ctx: { user: USER_OWNER, activeCompany: COMPANY_A, role: 'member' },
    });

    const res = await memberDelete(
      makeJsonReq(`http://localhost/api/members/${USER_MEMBER_ID}`, 'DELETE'),
      { params: Promise.resolve({ user_id: USER_MEMBER_ID }) }
    );
    expect(res.status).toBe(403);
  });

  it('DELETE /api/members/invites/[id] revokes a pending invite and writes audit log', async () => {
    const inviteId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

    mocks.requireCompanyAuth.mockResolvedValueOnce({
      ok: false,
      response: apiError(403, 'forbidden', 'Admins only'),
    });
    const forbiddenRes = await inviteRevokeDelete(
      makeJsonReq(`http://localhost/api/members/invites/${inviteId}`, 'DELETE'),
      { params: Promise.resolve({ id: inviteId }) }
    );
    expect(forbiddenRes.status).toBe(403);

    mocks.requireCompanyAuth.mockResolvedValue({
      ok: true,
      ctx: { user: USER_OWNER, activeCompany: COMPANY_A, role: 'owner' },
    });

    const badIdRes = await inviteRevokeDelete(
      makeJsonReq('http://localhost/api/members/invites/not-a-uuid', 'DELETE'),
      { params: Promise.resolve({ id: 'not-a-uuid' }) }
    );
    expect(badIdRes.status).toBe(400);

    const existingInvite = { id: inviteId, email: 'pending@alpha.bd', role: 'member' };
    mocks.createClient.mockResolvedValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: existingInvite, error: null }),
            }),
          }),
        }),
        delete: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({ error: null }),
          }),
        }),
      }),
    });

    const res = await inviteRevokeDelete(
      makeJsonReq(`http://localhost/api/members/invites/${inviteId}`, 'DELETE'),
      { params: Promise.resolve({ id: inviteId }) }
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toEqual({ revoked: true, id: inviteId });
    expect(mocks.writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'member.invite_revoke',
        entity: 'invite',
        entityId: inviteId,
        companyId: COMPANY_A.id,
      })
    );
  });
});
