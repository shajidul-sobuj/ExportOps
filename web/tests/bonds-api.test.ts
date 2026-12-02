import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { computeBondBalance, computeLcBalance, daysUntilDhaka, formatMoney } from '@/lib/format';

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  requireCompanyAuth: vi.fn(),
  writeAuditLog: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({ createClient: mocks.createClient }));
vi.mock('@/lib/auth/tenancy', () => ({
  requireCompanyAuth: mocks.requireCompanyAuth,
  writeAuditLog: mocks.writeAuditLog,
}));

import { POST as createBondPost } from '@/app/api/bonds/route';
import { POST as addUtilPost } from '@/app/api/bonds/[id]/utilizations/route';
import { POST as closeLcPost } from '@/app/api/lcs/[id]/close/route';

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
const BOND_ID = '66666666-6666-4666-8666-666666666666';
const LC_ID = '77777777-7777-4777-8777-777777777777';

function makeReq(url: string, body?: unknown) {
  return new NextRequest(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe('BondIQ balance math & Dhaka formatting', () => {
  it('computes LC remaining balance including +5% tolerance and row tones', () => {
    const ok = computeLcBalance({ amount: 120000, tolPlus: 5, used: 78000, expiryDaysLeft: 45 });
    expect(ok.remaining).toBe(42000);
    expect(ok.maxWithTolerance).toBe(126000);
    expect(ok.remainingWithTolerance).toBe(48000);
    expect(ok.rowTone).toBe('neutral');

    const amber = computeLcBalance({ amount: 120000, tolPlus: 5, used: 112000, expiryDaysLeft: 30 });
    expect(amber.rowTone).toBe('amber'); // remaining < 10%

    const red = computeLcBalance({ amount: 120000, tolPlus: 5, used: 130000, expiryDaysLeft: 30 });
    expect(red.remainingWithTolerance).toBe(-4000);
    expect(red.rowTone).toBe('red');
  });

  it('computes bond balance, money formatting, and Asia/Dhaka countdown', () => {
    expect(computeBondBalance(5000, 4000)).toEqual({
      allowedQty: 5000,
      used: 4000,
      remaining: 1000,
      pctUsed: 80,
    });
    expect(formatMoney(125000, 'USD')).toBe('USD 125,000.00');
    expect(daysUntilDhaka('2026-12-12', new Date('2026-12-02T06:00:00Z'))).toBe(10);
  });
});

describe('Day 5 BondIQ API routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireCompanyAuth.mockResolvedValue({
      ok: true,
      ctx: { user: USER, activeCompany: COMPANY, role: 'admin' },
    });
    mocks.writeAuditLog.mockResolvedValue(undefined);
  });

  it('POST /api/bonds creates a UD entry and logs audit event', async () => {
    mocks.createClient.mockResolvedValue({
      from: vi.fn().mockReturnValue({
        insert: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({
              data: { id: BOND_ID, kind: 'ud', reference_no: 'UD-2026-01', allowed_qty: 5000 },
              error: null,
            }),
          }),
        }),
      }),
    });

    const res = await createBondPost(
      makeReq('http://localhost/api/bonds', {
        kind: 'ud',
        reference_no: 'UD-2026-01',
        allowed_qty: 5000,
        unit: 'KG',
      })
    );
    expect(res.status).toBe(201);
    expect(mocks.writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'bond.create', entityId: BOND_ID })
    );
  });

  it('POST /api/bonds/[id]/utilizations returns 409 exceeds_balance without override, succeeds & audits with override=true', async () => {
    const insertSingle = vi.fn().mockResolvedValue({
      data: { id: 'util-1', qty_used: 1500 },
      error: null,
    });

    mocks.createClient.mockResolvedValue({
      from: vi.fn((table: string) => {
        if (table === 'bond_balances') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: { bond_entry_id: BOND_ID, reference_no: 'UD-1', allowed_qty: 5000, used: 4000, remaining: 1000, unit: 'KG' },
                    error: null,
                  }),
                }),
              }),
            }),
          };
        }
        return {
          insert: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnValue({ single: insertSingle }),
          }),
        };
      }),
    });

    const blocked = await addUtilPost(
      makeReq(`http://localhost/api/bonds/${BOND_ID}/utilizations`, { qty_used: 1500 }),
      { params: Promise.resolve({ id: BOND_ID }) }
    );
    const blockedJson = await blocked.json();
    expect(blocked.status).toBe(409);
    expect(blockedJson.code).toBe('exceeds_balance');
    expect(blockedJson.over_by).toBe(500);

    const overridden = await addUtilPost(
      makeReq(`http://localhost/api/bonds/${BOND_ID}/utilizations`, {
        qty_used: 1500,
        override: true,
        note: 'Emergency amendment filed',
      }),
      { params: Promise.resolve({ id: BOND_ID }) }
    );
    expect(overridden.status).toBe(201);
    expect(mocks.writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'bond.utilization_override',
        after: expect.objectContaining({ over_by: 500, override: true }),
      })
    );
  });

  it('POST /api/lcs/[id]/close marks LC closed and writes audit log', async () => {
    mocks.createClient.mockResolvedValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: LC_ID, status: 'open', lc_number: 'LC-2026-0457' },
                error: null,
              }),
            }),
          }),
        }),
        update: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: { id: LC_ID, status: 'closed' }, error: null }),
              }),
            }),
          }),
        }),
      }),
    });

    const res = await closeLcPost(makeReq(`http://localhost/api/lcs/${LC_ID}/close`), {
      params: Promise.resolve({ id: LC_ID }),
    });
    expect(res.status).toBe(200);
    expect(mocks.writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'lc.closed', entityId: LC_ID })
    );
  });
});
