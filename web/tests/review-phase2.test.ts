import { readFileSync } from 'fs';
import path from 'path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  requireCompanyAuth: vi.fn(),
  writeAuditLog: vi.fn(),
  validate: vi.fn(),
}));
vi.mock('@/lib/supabase/server', () => ({ createClient: mocks.createClient }));
vi.mock('@/lib/auth/tenancy', () => ({
  requireCompanyAuth: mocks.requireCompanyAuth,
  writeAuditLog: mocks.writeAuditLog,
}));
vi.mock('@/lib/worker/client', () => ({ triggerWorkerValidateShipment: mocks.validate }));

import { PATCH as patchShipment } from '@/app/api/shipments/[id]/route';
import { POST as postFindingStatus } from '@/app/api/discrepancies/[id]/status/route';
import { computeCompanyAlerts, presentationDeadline } from '@/lib/alerts/compute';
import { mergeAmendedLcTerms } from '@/lib/bonds/lc-amendments';
import { buildRequiredDocChecklist, classifyRequiredDocument } from '@/lib/shipments/required-docs';
import { revalidateShipmentsForLc } from '@/lib/shipments/revalidate';

const ID = '22222222-2222-4222-8222-222222222222';
const COMPANY = { id: '11111111-1111-4111-8111-111111111111' };

/** Chainable stand-in: every filter returns itself, single()/maybeSingle() return the row. */
function clientFor(row: Record<string, unknown>) {
  const update = vi.fn();
  const chain: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'neq', 'order']) chain[m] = vi.fn(() => chain);
  chain.update = (patch: Record<string, unknown>) => {
    update(patch);
    return chain;
  };
  chain.maybeSingle = async () => ({ data: row, error: null });
  chain.single = async () => ({ data: { ...row, ...update.mock.calls.at(-1)?.[0] }, error: null });
  mocks.createClient.mockResolvedValue({ from: () => chain });
  return update;
}
const req = (body: unknown) =>
  new NextRequest('http://localhost/x', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
const ctx = { params: Promise.resolve({ id: ID }) };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.validate.mockResolvedValue({ ok: true });
  mocks.requireCompanyAuth.mockResolvedValue({
    ok: true,
    ctx: { user: { id: 'u1' }, activeCompany: COMPANY, role: 'member', isDemoMode: false },
  });
});

describe('P4 required documents', () => {
  it('classifies LC wording exactly like the worker', () => {
    const file = path.resolve(__dirname, '../../worker/tests/fixtures/required_docs_cases.json');
    const cases = JSON.parse(readFileSync(file, 'utf8')) as { label: string; types: string[] }[];
    for (const c of cases) expect(classifyRequiredDocument(c.label), c.label).toEqual(c.types);
  });

  it('gives unreadable documents a tick box under the LC label the worker looks up', () => {
    expect(buildRequiredDocChecklist([{ document: ' Insurance policy for 110% of invoice value ' }])).toEqual([
      { label: 'Insurance policy for 110% of invoice value', extractableType: null },
    ]);
  });

  it('re-runs the checks when a document is ticked', async () => {
    clientFor({ id: ID, status: 'in_progress', lc_id: null });
    await patchShipment(req({ manual_checklist: { 'Certificate of Origin': true } }), ctx);
    expect(mocks.validate).toHaveBeenCalledWith(ID, COMPANY.id);
  });
});

describe('P10 honest status', () => {
  it('does not let a client set ready_to_ship, or ship a shipment that is not ready', async () => {
    const update = clientFor({ id: ID, status: 'in_progress', lc_id: null });
    expect((await patchShipment(req({ status: 'ready_to_ship' }), ctx)).status).toBe(409);
    expect((await patchShipment(req({ status: 'shipped' }), ctx)).status).toBe(409);
    expect(update).not.toHaveBeenCalled();
  });

  it('does not accept closed as proof of readiness, or a status change bundled with rule inputs', async () => {
    let update = clientFor({ id: ID, status: 'closed', lc_id: null });
    expect((await patchShipment(req({ status: 'shipped' }), ctx)).status).toBe(409);
    expect(update).not.toHaveBeenCalled();
    update = clientFor({ id: ID, status: 'ready_to_ship', lc_id: null });
    expect((await patchShipment(req({ status: 'shipped', lc_id: null }), ctx)).status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });

  it('re-checks at the moment of shipping and fails closed', async () => {
    let update = clientFor({ id: ID, status: 'ready_to_ship', lc_id: null });
    mocks.validate.mockResolvedValue({ ok: true, shipment_status: 'in_progress' });
    expect((await patchShipment(req({ status: 'shipped' }), ctx)).status).toBe(409);
    expect(update).not.toHaveBeenCalled();

    update = clientFor({ id: ID, status: 'ready_to_ship', lc_id: null });
    mocks.validate.mockResolvedValue(null);
    expect((await patchShipment(req({ status: 'shipped' }), ctx)).status).toBe(502);
    expect(update.mock.calls).toEqual([[{ status: 'in_progress' }]]); // held, never shipped
  });

  it('needs a note to resolve, and re-checks the shipment after an acknowledgement', async () => {
    const update = clientFor({ id: ID, shipment_id: 'ship-1', status: 'open', rule_id: 'R21' });
    expect((await postFindingStatus(req({ status: 'resolved' }), ctx)).status).toBe(400);
    expect(update).not.toHaveBeenCalled();
    expect((await postFindingStatus(req({ status: 'acknowledged', note: 'B/L follows sailing' }), ctx)).status).toBe(200);
    expect(mocks.validate).toHaveBeenCalledWith('ship-1', COMPANY.id);
  });
});

describe('P7 LC amendments', () => {
  it('keeps terms the amendment leaves blank and applies the ones it states', () => {
    const merged = mergeAmendedLcTerms(
      { amount: 100000, currency: 'USD', tol_plus: 5, partial_allowed: false, required_documents: [{ document: 'Invoice' }] },
      { amount: 120000, currency: null, tol_plus: null, partial_allowed: null, required_documents: [], document_id: 'new' }
    );
    expect(merged).toEqual({
      amount: 120000,
      currency: 'USD',
      tol_plus: 5,
      partial_allowed: false,
      required_documents: [{ document: 'Invoice' }],
      document_id: 'new',
    });
  });

  it('re-checks linked shipments and reports the ones it could not reach', async () => {
    const held = vi.fn();
    const holdChain = { eq: (col: string, val: string) => { held(col, val); return holdChain; } };
    const chain = { update: () => holdChain, select: () => chain, eq: () => chain, neq: async () => ({ data: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], error: null }) };
    mocks.validate.mockImplementation(async (id: string) => (id === 'b' ? null : { ok: true }));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await revalidateShipmentsForLc({ from: () => chain } as never, COMPANY.id, 'lc-1', 'c')).toEqual({ checked: 1, failed: 1 });
    expect(held).toHaveBeenCalledWith('id', 'b');
    expect(held).not.toHaveBeenCalledWith('id', 'a');
    log.mockRestore();
  });
});

describe('P3 presentation deadline', () => {
  it('uses the LC period, defaults to 21 days, and is capped by LC expiry', () => {
    expect(presentationDeadline('2026-12-01', 15, null)).toBe('2026-12-16');
    expect(presentationDeadline('2026-12-01', null, null)).toBe('2026-12-22');
    expect(presentationDeadline('2026-12-01', null, '2026-12-10')).toBe('2026-12-10');
    // out-of-range periods fall back to the default instead of silencing the alert
    expect(presentationDeadline('2026-12-01', 1e15, null)).toBe('2026-12-22');
    expect(presentationDeadline('9999-12-30', null, null)).toBeNull();
  });

  it.each([
    ['2026-12-19T03:00:00Z', 'error', ':3'],
    ['2026-12-22T03:00:00Z', 'error', ':1'],
    ['2026-12-23T03:00:00Z', 'error', ':0'],
    ['2026-12-10T03:00:00Z', 'warning', ':14'],
  ])('alerts at %s', (now, severity, suffix) => {
    const [alert] = computeCompanyAlerts({
      companyId: 'c', lcs: [], bonds: [], shipments: [], now: new Date(now),
      presentations: [{ shipment_id: 's', reference: 'EXP-1', lc_id: 'l', lc_number: 'LC-1', shipped_on: '2026-12-01', presentation_days: null, lc_expiry_date: null }],
    });
    expect(alert).toMatchObject({ kind: 'presentation_due', severity, due_date: '2026-12-22' });
    expect(alert.dedupe_key.endsWith(suffix)).toBe(true);
    expect(alert.message.includes(' was ')).toBe(suffix === ':0');
  });
});
