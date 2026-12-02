import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  requireCompanyAuth: vi.fn(),
  writeAuditLog: vi.fn(),
  getMonthlyUsage: vi.fn(),
  incrementShipmentsCreated: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({
  createClient: mocks.createClient,
}));

vi.mock('@/lib/auth/tenancy', () => ({
  requireCompanyAuth: mocks.requireCompanyAuth,
  writeAuditLog: mocks.writeAuditLog,
}));

vi.mock('@/lib/usage', () => ({
  getMonthlyUsage: mocks.getMonthlyUsage,
  incrementShipmentsCreated: mocks.incrementShipmentsCreated,
}));

import { GET as listShipments, POST as createShipment } from '@/app/api/shipments/route';
import { GET as getShipment, PATCH as patchShipment } from '@/app/api/shipments/[id]/route';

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

function makeReq(url: string, method: string, body?: unknown) {
  return new NextRequest(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe('Day 2 Shipments CRUD API routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireCompanyAuth.mockResolvedValue({
      ok: true,
      ctx: { user: USER, activeCompany: COMPANY, role: 'member' },
    });
    mocks.getMonthlyUsage.mockResolvedValue({ docs_processed: 0, shipments_created: 0 });
    mocks.incrementShipmentsCreated.mockResolvedValue(undefined);
    mocks.writeAuditLog.mockResolvedValue(undefined);
  });

  it('POST /api/shipments enforces monthly plan limit', async () => {
    mocks.getMonthlyUsage.mockResolvedValue({ docs_processed: 0, shipments_created: 20 });

    const res = await createShipment(
      makeReq('http://localhost/api/shipments', 'POST', { reference: 'EXP-2026-021' })
    );
    const json = await res.json();

    expect(res.status).toBe(403);
    expect(json.error.code).toBe('plan_limit');
  });

  it('POST /api/shipments creates shipment, increments usage counter, and writes audit log', async () => {
    const created = {
      id: SHIPMENT_ID,
      company_id: COMPANY.id,
      reference: 'EXP-2026-045',
      buyer_name: 'Northwind Retail GmbH',
      po_numbers: ['4471'],
      status: 'draft',
    };

    mocks.createClient.mockResolvedValue({
      from: vi.fn().mockReturnValue({
        insert: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: created, error: null }),
          }),
        }),
      }),
    });

    const res = await createShipment(
      makeReq('http://localhost/api/shipments', 'POST', {
        reference: 'EXP-2026-045',
        buyer_name: 'Northwind Retail GmbH',
        po_numbers: ['4471'],
        planned_ship_date: '2026-12-20',
      })
    );
    const json = await res.json();

    expect(res.status).toBe(201);
    expect(json.shipment.reference).toBe('EXP-2026-045');
    expect(mocks.incrementShipmentsCreated).toHaveBeenCalledWith(COMPANY.id);
    expect(mocks.writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'shipment.create', entityId: SHIPMENT_ID })
    );
  });

  it('GET /api/shipments filters by query string across reference, buyer, and PO', async () => {
    const rows = [
      { id: '1', reference: 'EXP-001', buyer_name: 'Northwind', po_numbers: ['4471'], status: 'draft' },
      { id: '2', reference: 'EXP-002', buyer_name: 'Zara', po_numbers: ['9999'], status: 'in_progress' },
    ];
    mocks.createClient.mockResolvedValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            order: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue({ data: rows, error: null }),
            }),
          }),
        }),
      }),
    });

    const res = await listShipments(makeReq('http://localhost/api/shipments?q=4471', 'GET'));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.shipments).toHaveLength(1);
    expect(json.shipments[0].reference).toBe('EXP-001');
  });

  it('GET & PATCH /api/shipments/[id] validate UUID and return 404 when missing', async () => {
    const badRes = await getShipment(makeReq('http://localhost/api/shipments/not-a-uuid', 'GET'), {
      params: Promise.resolve({ id: 'not-a-uuid' }),
    });
    expect(badRes.status).toBe(400);

    mocks.createClient.mockResolvedValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
            }),
          }),
        }),
      }),
    });

    const missingRes = await patchShipment(
      makeReq(`http://localhost/api/shipments/${SHIPMENT_ID}`, 'PATCH', { buyer_name: 'Updated' }),
      { params: Promise.resolve({ id: SHIPMENT_ID }) }
    );
    expect(missingRes.status).toBe(404);
  });
});
