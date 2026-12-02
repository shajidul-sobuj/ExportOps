import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  requireCompanyAuth: vi.fn(),
  writeAuditLog: vi.fn(),
  triggerWorkerValidateShipment: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({ createClient: mocks.createClient }));
vi.mock('@/lib/auth/tenancy', () => ({
  requireCompanyAuth: mocks.requireCompanyAuth,
  writeAuditLog: mocks.writeAuditLog,
}));
vi.mock('@/lib/worker/client', () => ({
  triggerWorkerValidateShipment: mocks.triggerWorkerValidateShipment,
}));

import { POST as validatePost } from '@/app/api/shipments/[id]/validate/route';
import { POST as statusPost } from '@/app/api/discrepancies/[id]/status/route';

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
const SHIPMENT_ID = '22222222-2222-4222-8222-222222222222';
const DISC_ID = '55555555-5555-4555-8555-555555555555';

function makeReq(url: string, body?: unknown) {
  return new NextRequest(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe('Day 4 Discrepancy & Shipment Validation API routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireCompanyAuth.mockResolvedValue({
      ok: true,
      ctx: { user: USER, activeCompany: COMPANY, role: 'member' },
    });
    mocks.writeAuditLog.mockResolvedValue(undefined);
  });

  it('POST /api/shipments/[id]/validate triggers worker and returns counts', async () => {
    mocks.createClient.mockResolvedValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: { id: SHIPMENT_ID }, error: null }),
            }),
          }),
        }),
      }),
    });
    mocks.triggerWorkerValidateShipment.mockResolvedValue({
      ok: true,
      errors: 2,
      warnings: 1,
      infos: 0,
      shipment_status: 'in_progress',
    });

    const res = await validatePost(makeReq(`http://localhost/api/shipments/${SHIPMENT_ID}/validate`), {
      params: Promise.resolve({ id: SHIPMENT_ID }),
    });
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toEqual({ ok: true, errors: 2, warnings: 1, infos: 0, shipment_status: 'in_progress' });
  });

  it('POST /api/discrepancies/[id]/status requires note for acknowledge and logs audit row', async () => {
    const noNoteRes = await statusPost(
      makeReq(`http://localhost/api/discrepancies/${DISC_ID}/status`, { status: 'acknowledged' }),
      { params: Promise.resolve({ id: DISC_ID }) }
    );
    expect(noNoteRes.status).toBe(400);

    mocks.createClient.mockResolvedValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: DISC_ID, shipment_id: SHIPMENT_ID, rule_id: 'R09', severity: 'warning', status: 'open' },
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
                  data: { id: DISC_ID, status: 'acknowledged' },
                  error: null,
                }),
              }),
            }),
          }),
        }),
      }),
    });

    const okRes = await statusPost(
      makeReq(`http://localhost/api/discrepancies/${DISC_ID}/status`, {
        status: 'acknowledged',
        note: 'Buyer waived LC quote on invoice',
      }),
      { params: Promise.resolve({ id: DISC_ID }) }
    );
    expect(okRes.status).toBe(200);
    expect(mocks.writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'discrepancy.acknowledged', entityId: DISC_ID })
    );
  });
});
