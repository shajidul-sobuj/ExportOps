import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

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

import { DELETE } from '@/app/api/bonds/[id]/utilizations/[uid]/route';

const COMPANY_ID = '11111111-1111-4111-8111-111111111111';
const BOND_ID = '22222222-2222-4222-8222-222222222222';
const UTIL_ID = '33333333-3333-4333-8333-333333333333';

function setup(row: Record<string, unknown> | null) {
  const deleteEqs: [string, unknown][] = [];
  const del = {
    eq: vi.fn((col: string, val: unknown) => {
      deleteEqs.push([col, val]);
      return Object.assign(Promise.resolve({ error: null }), del);
    }),
  };
  const selectChain = {
    eq: vi.fn(() => selectChain),
    maybeSingle: vi.fn().mockResolvedValue({ data: row, error: null }),
  };
  mocks.createClient.mockResolvedValue({
    from: vi.fn(() => ({
      select: vi.fn(() => selectChain),
      delete: vi.fn(() => del),
    })),
  });
  return deleteEqs;
}

function call() {
  return DELETE(new NextRequest(`http://localhost/api/bonds/${BOND_ID}/utilizations/${UTIL_ID}`, { method: 'DELETE' }), {
    params: Promise.resolve({ id: BOND_ID, uid: UTIL_ID }),
  });
}

describe('DELETE /api/bonds/[id]/utilizations/[uid]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireCompanyAuth.mockResolvedValue({
      ok: true,
      ctx: { user: { id: 'user-1' }, activeCompany: { id: COMPANY_ID }, role: 'owner' },
    });
  });

  it('refuses to delete an auto-posted utilization (409) and never issues the delete', async () => {
    const deleteEqs = setup({ id: UTIL_ID, qty_used: 10, bond_entry_id: BOND_ID, is_auto: true });
    const res = await call();
    expect(res.status).toBe(409);
    expect(deleteEqs).toEqual([]);
    expect(mocks.writeAuditLog).not.toHaveBeenCalled();
  });

  it('deletes a manual utilization scoped to the company and is_auto = false', async () => {
    const deleteEqs = setup({ id: UTIL_ID, qty_used: 10, bond_entry_id: BOND_ID, is_auto: false });
    const res = await call();
    expect(res.status).toBe(200);
    expect(deleteEqs).toEqual([
      ['company_id', COMPANY_ID],
      ['id', UTIL_ID],
      ['is_auto', false],
    ]);
    expect(mocks.writeAuditLog).toHaveBeenCalled();
  });

  it('returns 404 when the row is not in the active company', async () => {
    setup(null);
    expect((await call()).status).toBe(404);
  });
});
