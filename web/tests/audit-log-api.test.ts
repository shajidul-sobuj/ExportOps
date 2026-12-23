import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  createAdminClient: vi.fn(),
  requireCompanyAuth: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({
  createClient: mocks.createClient,
}));

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: mocks.createAdminClient,
}));

vi.mock('@/lib/auth/tenancy', () => ({
  requireCompanyAuth: mocks.requireCompanyAuth,
}));

import { GET as getAuditLog } from '@/app/api/audit-log/route';
import { resolveAuditActors } from '@/lib/audit/actors';
import {
  AUDIT_CSV_MAX_ROWS,
  decodeAuditCursor,
  dhakaDayBounds,
  encodeAuditCursor,
} from '@/lib/audit/query';
import { humanizeAction, humanizeEntity } from '@/lib/audit/labels';
import { createDemoSupabaseClient, resetDemoTables } from '@/lib/auth/demo-client';
import { DEMO_COMPANY_ID, DEMO_EMAIL, DEMO_USER_ID } from '@/lib/auth/demo';

const COMPANY_ID = '11111111-1111-4111-8111-111111111111';
const OWNER_USER = { id: '22222222-2222-4222-8222-222222222222', email: 'owner@dhaka-apparel.bd' };

interface MockQueryCall {
  method: string;
  args: unknown[];
}

function buildMockSupabase(opts: {
  auditPages?: Array<{ data: unknown[] | null; error: unknown }>;
  profiles?: Array<{ id: string; full_name: string | null }>;
  memberIds?: string[];
}) {
  const calls: MockQueryCall[] = [];
  let pageIndex = 0;

  const client = {
    from: vi.fn((table: string) => {
      if (table === 'memberships') {
        const ids = opts.memberIds ?? [OWNER_USER.id];
        const memChain = {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          in: vi.fn().mockResolvedValue({
            data: ids.map((user_id) => ({ user_id })),
            error: null,
          }),
        };
        return memChain;
      }

      if (table === 'profiles') {
        const profResult = { data: opts.profiles ?? [], error: null };
        const profChain = {
          select: vi.fn().mockReturnThis(),
          in: vi.fn().mockResolvedValue(profResult),
        };
        return profChain;
      }

      const result =
        opts.auditPages?.[Math.min(pageIndex, (opts.auditPages?.length ?? 1) - 1)] ?? {
          data: [],
          error: null,
        };
      pageIndex += 1;

      const chain: Record<string, unknown> = {};
      const record = (method: string) =>
        vi.fn((...args: unknown[]) => {
          calls.push({ method, args });
          return chain;
        });

      chain.select = record('select');
      chain.eq = record('eq');
      chain.ilike = record('ilike');
      chain.gte = record('gte');
      chain.lt = record('lt');
      chain.or = record('or');
      chain.order = record('order');
      chain.limit = record('limit');
      chain.then = (resolve: (val: unknown) => void) => resolve(result);
      return chain;
    }),
  };

  return { client, calls };
}

describe('Tenant Audit Log API (GET /api/audit-log)', () => {
  const originalServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    mocks.requireCompanyAuth.mockResolvedValue({
      ok: true,
      ctx: {
        user: OWNER_USER,
        activeCompany: {
          id: COMPANY_ID,
          name: 'Dhaka Apparel Exports Ltd',
          legal_name: 'Dhaka Apparel Exports Limited',
          country: 'BD',
          plan: 'growth',
        },
        role: 'owner',
        isDemoMode: false,
      },
    });
  });

  it('returns 401 when unauthenticated', async () => {
    mocks.requireCompanyAuth.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: { code: 'unauthenticated' } }, { status: 401 }),
    });

    const res = await getAuditLog(new NextRequest('http://localhost/api/audit-log'));
    expect(res.status).toBe(401);
    expect(mocks.requireCompanyAuth).toHaveBeenCalledWith({ roles: ['owner', 'admin'] });
  });

  it('returns 403 for member role', async () => {
    mocks.requireCompanyAuth.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: { code: 'forbidden' } }, { status: 403 }),
    });

    const res = await getAuditLog(new NextRequest('http://localhost/api/audit-log'));
    expect(res.status).toBe(403);
    expect(mocks.requireCompanyAuth).toHaveBeenCalledWith({ roles: ['owner', 'admin'] });
  });

  it('validates query parameters with Zod and rejects invalid limit, dates, or cursor', async () => {
    const badLimit = await getAuditLog(new NextRequest('http://localhost/api/audit-log?limit=101'));
    expect(badLimit.status).toBe(400);

    const zeroLimit = await getAuditLog(new NextRequest('http://localhost/api/audit-log?limit=0'));
    expect(zeroLimit.status).toBe(400);

    const badDate = await getAuditLog(
      new NextRequest('http://localhost/api/audit-log?from=2026-02-30')
    );
    expect(badDate.status).toBe(400);

    const invertedRange = await getAuditLog(
      new NextRequest('http://localhost/api/audit-log?from=2026-12-25&to=2026-12-20')
    );
    expect(invertedRange.status).toBe(400);

    const badCursor = await getAuditLog(
      new NextRequest('http://localhost/api/audit-log?cursor=not-a-valid-cursor')
    );
    expect(badCursor.status).toBe(400);

    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it('applies company scoping, action prefix, entity, Asia/Dhaka date bounds, and keyset cursor', async () => {
    const cursor = encodeAuditCursor({
      created_at: '2026-12-23T10:00:00.000+00:00',
      id: '550',
    });
    expect(decodeAuditCursor(cursor)).toEqual({
      created_at: '2026-12-23T10:00:00.000Z',
      id: '550',
    });

    const rows = [
      {
        id: 549,
        company_id: COMPANY_ID,
        user_id: OWNER_USER.id,
        action: 'document.confirm',
        entity: 'document',
        entity_id: '33333333-3333-4333-8333-333333333333',
        after: { invoice_number: 'INV-045' },
        created_at: '2026-12-23T09:30:00.000Z',
      },
      {
        id: 548,
        company_id: COMPANY_ID,
        user_id: null,
        action: 'document.processed',
        entity: 'document',
        entity_id: '44444444-4444-4444-8444-444444444444',
        after: { pages: 2 },
        created_at: '2026-12-23T08:15:00.000Z',
      },
    ];

    const { client, calls } = buildMockSupabase({
      auditPages: [{ data: rows, error: null }],
      profiles: [{ id: OWNER_USER.id, full_name: 'Tariq Rahman' }],
    });
    mocks.createClient.mockResolvedValue(client);

    const url =
      `http://localhost/api/audit-log?limit=1&action=document_100%25&entity=document` +
      `&from=2026-12-23&to=2026-12-23&cursor=${encodeURIComponent(cursor)}`;
    const res = await getAuditLog(new NextRequest(url));
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.has_more).toBe(true);
    expect(body.items).toHaveLength(1);
    expect(body.items[0]).toMatchObject({
      id: '549',
      action: 'document.confirm',
      entity: 'document',
      actor: {
        id: OWNER_USER.id,
        name: 'Tariq Rahman',
        email: OWNER_USER.email,
      },
      details_preview: '{"invoice_number":"INV-045"}',
    });
    expect(decodeAuditCursor(body.next_cursor)).toEqual({
      created_at: '2026-12-23T09:30:00.000Z',
      id: '549',
    });

    // Verify tenancy, escaped LIKE prefix, entity, Dhaka bounds, and keyset OR clause
    expect(calls).toContainEqual({ method: 'eq', args: ['company_id', COMPANY_ID] });
    expect(calls).toContainEqual({ method: 'ilike', args: ['action', 'document\\_100\\%%'] });
    expect(calls).toContainEqual({ method: 'eq', args: ['entity', 'document'] });
    expect(calls).toContainEqual({ method: 'gte', args: ['created_at', '2026-12-22T18:00:00.000Z'] });
    expect(calls).toContainEqual({ method: 'lt', args: ['created_at', '2026-12-23T18:00:00.000Z'] });
    expect(calls).toContainEqual({
      method: 'or',
      args: ['created_at.lt.2026-12-23T10:00:00.000Z,and(created_at.eq.2026-12-23T10:00:00.000Z,id.lt.550)'],
    });
    expect(calls).toContainEqual({ method: 'limit', args: [2] });
  });

  it('streams formula-injection-safe CSV with ?format=csv', async () => {
    const rows = [
      {
        id: 201,
        company_id: COMPANY_ID,
        user_id: OWNER_USER.id,
        action: 'shipment.update',
        entity: 'shipment',
        entity_id: '55555555-5555-4555-8555-555555555555',
        after: { notes: '=HYPERLINK("http://evil.test","click")' },
        created_at: '2026-12-23T06:00:00.000Z',
      },
      {
        id: 200,
        company_id: COMPANY_ID,
        user_id: null,
        action: '=CMD("calc")',
        entity: 'document',
        entity_id: null,
        after: '+1+2, "quoted"',
        created_at: '2026-12-23T05:00:00.000Z',
      },
    ];

    const { client } = buildMockSupabase({
      auditPages: [{ data: rows, error: null }],
      profiles: [{ id: OWNER_USER.id, full_name: '@Admin, "Ops"' }],
    });
    mocks.createClient.mockResolvedValue(client);

    const res = await getAuditLog(
      new NextRequest('http://localhost/api/audit-log?format=csv')
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('text/csv; charset=utf-8');
    expect(res.headers.get('Content-Disposition')).toMatch(
      /^attachment; filename="exportops-audit-log-\d{4}-\d{2}-\d{2}\.csv"$/
    );
    expect(res.headers.get('Cache-Control')).toBe('no-store');

    const rawBytes = new Uint8Array(await res.arrayBuffer());
    // UTF-8 BOM (EF BB BF) for Excel compatibility
    expect(Array.from(rawBytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    const csvText = new TextDecoder('utf-8').decode(rawBytes);
    expect(
      csvText.startsWith(
        '"Timestamp (Asia/Dhaka)","Actor Name","Actor Email","Action","Action Label","Entity","Entity ID","Details"\r\n'
      )
    ).toBe(true);
    // Formula prefixes neutralised and quotes/commas properly escaped
    expect(csvText).toContain(`"'@Admin, ""Ops"""`);
    expect(csvText).toContain(`"'=CMD(""calc"")"`);
    expect(csvText).toContain(`"'+1+2, ""quoted"""`);
    expect(csvText).toContain('"23 Dec 2026, 12:00 BST"');
    expect(csvText).toContain('"System"');
    expect(AUDIT_CSV_MAX_ROWS).toBe(10_000);
  });

  it('scopes actor resolution to active company memberships and masks non-members and support actors with no email (en + bn)', async () => {
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-test';
    const FORMER_UID = '66666666-6666-4666-8666-666666666666';
    const SUPPORT_UID = '77777777-7777-4777-8777-777777777777';

    const getUserById = vi.fn(async (uid: string) => ({
      data: {
        user: {
          id: uid,
          email:
            uid === OWNER_USER.id
              ? OWNER_USER.email
              : uid === SUPPORT_UID
                ? 'founder-secret@exportops.app'
                : 'former-secret@other.bd',
          user_metadata: {
            full_name: uid === OWNER_USER.id ? 'Tariq Rahman' : 'Secret Person',
          },
        },
      },
    }));

    const memEq = vi.fn().mockReturnValue({
      in: vi.fn().mockResolvedValue({
        data: [{ user_id: OWNER_USER.id }],
        error: null,
      }),
    });

    mocks.createAdminClient.mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'memberships') {
          return { select: vi.fn().mockReturnValue({ eq: memEq }) };
        }
        if (table === 'profiles') {
          return {
            select: vi.fn().mockReturnValue({
              in: vi.fn().mockResolvedValue({
                data: [{ id: OWNER_USER.id, full_name: 'Tariq Rahman' }],
                error: null,
              }),
            }),
          };
        }
        return {};
      }),
      auth: { admin: { getUserById } },
    });

    const rows = [
      {
        id: 303,
        company_id: COMPANY_ID,
        user_id: OWNER_USER.id,
        action: 'document.confirm',
        entity: 'document',
        entity_id: null,
        after: null,
        created_at: '2026-12-23T10:00:00.000Z',
      },
      {
        id: 302,
        company_id: COMPANY_ID,
        user_id: FORMER_UID,
        action: 'shipment.update',
        entity: 'shipment',
        entity_id: null,
        after: null,
        created_at: '2026-12-23T09:00:00.000Z',
      },
      {
        id: 301,
        company_id: COMPANY_ID,
        user_id: SUPPORT_UID,
        action: 'admin.invoice_paid',
        entity: 'billing_invoice',
        entity_id: null,
        after: null,
        created_at: '2026-12-23T08:00:00.000Z',
      },
    ];

    const { client } = buildMockSupabase({ auditPages: [{ data: rows, error: null }] });
    mocks.createClient.mockResolvedValue(client);

    // JSON response (en)
    const jsonRes = await getAuditLog(new NextRequest('http://localhost/api/audit-log'));
    expect(jsonRes.status).toBe(200);
    const body = await jsonRes.json();
    expect(memEq).toHaveBeenCalledWith('company_id', COMPANY_ID);
    // getUserById MUST only have been called for the active member, never for FORMER_UID or SUPPORT_UID
    expect(getUserById).toHaveBeenCalledTimes(1);
    expect(getUserById).toHaveBeenCalledWith(OWNER_USER.id);

    expect(body.items[0].actor).toMatchObject({
      id: OWNER_USER.id,
      name: 'Tariq Rahman',
      email: OWNER_USER.email,
      kind: 'member',
    });
    expect(body.items[1].actor).toEqual({
      id: null,
      name: 'Former member',
      email: null,
      kind: 'former_member',
    });
    expect(body.items[2].actor).toEqual({
      id: null,
      name: 'ExportOps support',
      email: null,
      kind: 'support',
    });

    // Bengali CSV export
    const { client: bnClient } = buildMockSupabase({ auditPages: [{ data: rows, error: null }] });
    mocks.createClient.mockResolvedValue(bnClient);
    const bnCsvRes = await getAuditLog(
      new NextRequest('http://localhost/api/audit-log?format=csv&locale=bn')
    );
    expect(bnCsvRes.status).toBe(200);
    const bnCsv = await bnCsvRes.text();
    expect(bnCsv).toContain('"প্রাক্তন সদস্য",""');
    expect(bnCsv).toContain('"ExportOps সাপোর্ট",""');
    expect(bnCsv).not.toContain('founder-secret@exportops.app');
    expect(bnCsv).not.toContain('former-secret@other.bd');

    // Platform scope (companyId: null) resolves all users without membership filtering
    getUserById.mockClear();
    const platformActors = await resolveAuditActors({
      supabase: client as never,
      companyId: null,
      userIds: [SUPPORT_UID],
      currentUser: OWNER_USER,
    });
    expect(getUserById).toHaveBeenCalledWith(SUPPORT_UID);
    expect(platformActors.get(SUPPORT_UID)).toMatchObject({
      id: SUPPORT_UID,
      email: 'founder-secret@exportops.app',
    });

    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  it('works end-to-end with demo mode client (filters, keyset pagination, actors, CSV)', async () => {
    resetDemoTables('audit-test-session');
    const demoSupabase = createDemoSupabaseClient(null, 'audit-test-session');
    mocks.createClient.mockResolvedValue(demoSupabase);
    mocks.requireCompanyAuth.mockResolvedValue({
      ok: true,
      ctx: {
        user: { id: DEMO_USER_ID, email: DEMO_EMAIL },
        activeCompany: {
          id: DEMO_COMPANY_ID,
          name: 'Sample Garments Ltd',
          legal_name: 'Sample Garments Limited',
          country: 'BD',
          plan: 'pilot',
        },
        role: 'owner',
        isDemoMode: true,
      },
    });

    // Page 1 with limit=2
    const page1Res = await getAuditLog(
      new NextRequest('http://localhost/api/audit-log?limit=2')
    );
    expect(page1Res.status).toBe(200);
    const page1 = await page1Res.json();
    expect(page1.items).toHaveLength(2);
    expect(page1.has_more).toBe(true);
    expect(page1.next_cursor).toBeTruthy();
    expect(page1.items[0].action).toBe('document.processed');
    expect(page1.items[1].actor.name).toBe('Rafiqul Islam (Demo)');
    expect(page1.items[1].actor.email).toBe(DEMO_EMAIL);

    // Page 2 via keyset cursor
    const page2Res = await getAuditLog(
      new NextRequest(
        `http://localhost/api/audit-log?limit=2&cursor=${encodeURIComponent(page1.next_cursor)}`
      )
    );
    expect(page2Res.status).toBe(200);
    const page2 = await page2Res.json();
    expect(page2.items).toHaveLength(2);
    expect(page2.has_more).toBe(false);
    expect(page2.items[0].actor.name).toBe('Nusrat Jahan');
    expect(page2.items[0].actor.email).toBe('nusrat@samplegarments.bd');

    // Action prefix + entity filter
    const filteredRes = await getAuditLog(
      new NextRequest('http://localhost/api/audit-log?action=shipment.&entity=shipment')
    );
    const filtered = await filteredRes.json();
    expect(filtered.items).toHaveLength(1);
    expect(filtered.items[0].action).toBe('shipment.create');

    // CSV export in demo mode
    const csvRes = await getAuditLog(
      new NextRequest('http://localhost/api/audit-log?format=csv&action=document.')
    );
    expect(csvRes.status).toBe(200);
    const csv = await csvRes.text();
    const lines = csv.trim().split('\r\n');
    expect(lines).toHaveLength(4); // header + 3 document.* demo rows

    resetDemoTables('audit-test-session');
  });

  it('computes Asia/Dhaka day bounds and localizes action & entity labels in en and bn', () => {
    expect(dhakaDayBounds('2026-12-23', '2026-12-23')).toEqual({
      fromIso: '2026-12-22T18:00:00.000Z',
      toExclusiveIso: '2026-12-23T18:00:00.000Z',
    });

    expect(humanizeAction('document.confirm', 'en')).toBe('Document confirmed');
    expect(humanizeAction('document.confirm', 'bn')).toBe('ডকুমেন্ট নিশ্চিত করা হয়েছে');
    expect(humanizeAction('company.export', 'en')).toBe('Company data exported');
    expect(humanizeAction('company.export', 'bn')).toBe('কোম্পানির ডেটা এক্সপোর্ট হয়েছে');
    expect(humanizeEntity('shipment', 'en')).toBe('Shipment');
    expect(humanizeEntity('shipment', 'bn')).toBe('শিপমেন্ট');
  });

  afterAll(() => {
    if (originalServiceKey !== undefined) {
      process.env.SUPABASE_SERVICE_ROLE_KEY = originalServiceKey;
    }
  });
});
