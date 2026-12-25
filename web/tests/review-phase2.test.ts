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
import { toPresentations, toSubmissionAlerts } from '@/lib/alerts/bank-inputs';
import { computeCompanyAlerts } from '@/lib/alerts/compute';
import { mergeAmendedLcTerms } from '@/lib/bonds/lc-amendments';
import { classifyRequiredDocument, requirementRows } from '@/lib/shipments/required-docs';
import { revalidateShipmentsForLc } from '@/lib/shipments/revalidate';

const ID = '22222222-2222-4222-8222-222222222222';
const COMPANY = { id: '11111111-1111-4111-8111-111111111111' };

/** Chainable stand-in: every filter returns itself, single()/maybeSingle() return the row. */
function clientFor(row: Record<string, unknown>) {
  const update = vi.fn();
  const chain: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'neq', 'order', 'limit']) chain[m] = vi.fn(() => chain);
  chain.insert = async () => ({ error: null });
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

  it('splits combined lines and stages rows like the worker', () => {
    const rows = requirementRows({
      required_documents: [{ document: 'Invoice and packing list', originals: 3, copies: 1 }, { document: ' Certificate of Origin ' }, { document: ' ' }],
      additional_conditions: ['All documents must quote the LC number', ''],
    });
    expect(rows.map((r) => [r.label, r.stage, r.doc_type, r.kind])).toEqual([
      ['Invoice and packing list (invoice)', 'ship', 'invoice', 'document'],
      ['Invoice and packing list (packing list)', 'ship', 'packing_list', 'document'],
      ['Certificate of Origin', 'bank', null, 'document'],
      ['All documents must quote the LC number', 'bank', null, 'condition'],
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
    let update = clientFor({ id: ID, status: 'ready_to_ship', lc_id: 'lc-1' });
    mocks.validate.mockResolvedValue({ ok: true, shipment_status: 'in_progress' });
    expect((await patchShipment(req({ status: 'shipped' }), ctx)).status).toBe(409);
    expect(update).not.toHaveBeenCalled();

    update = clientFor({ id: ID, status: 'ready_to_ship', lc_id: 'lc-1' });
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
    const chain = { insert: async () => ({ error: null }), update: () => holdChain, select: () => chain, eq: () => chain, neq: async () => ({ data: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], error: null }) };
    mocks.validate.mockImplementation(async (id: string) => (id === 'b' ? null : { ok: true }));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await revalidateShipmentsForLc({ from: () => chain } as never, COMPANY.id, 'lc-1', 'c')).toEqual({ checked: 1, failed: 1 });
    expect(held).toHaveBeenCalledWith('id', 'b');
    expect(held).not.toHaveBeenCalledWith('id', 'a');
    log.mockRestore();
  });
});

describe('bank deadlines and payment alerts', () => {
  const ship = (extra = {}) => ({ reference: 'EXP-1', lc_id: 'l', ...extra });

  it.each([
    ['2026-12-19T03:00:00Z', 'error', ':3'],
    ['2026-12-22T03:00:00Z', 'error', ':1'],
    ['2026-12-23T03:00:00Z', 'error', ':0'],
    ['2026-12-10T03:00:00Z', 'warning', ':14'],
  ])('presentation alert at %s', (now, severity, suffix) => {
    const [alert] = computeCompanyAlerts({
      companyId: 'c', lcs: [], bonds: [], shipments: [], now: new Date(now),
      presentations: [{ shipment_id: 's', reference: 'EXP-1', lc_id: 'l', present_by: '2026-12-22' }],
    });
    expect(alert).toMatchObject({ kind: 'presentation_due', severity, due_date: '2026-12-22' });
    expect(alert.dedupe_key.endsWith(suffix)).toBe(true);
    expect(alert.message.includes(' was ')).toBe(suffix === ':0');
  });

  it('uses only the newest verdict and stops once the papers are with the bank', () => {
    const verdicts = [
      { shipment_id: 'a', present_by: '2026-12-20', shipments: ship() },
      { shipment_id: 'a', present_by: '2026-12-31', shipments: ship() },
      { shipment_id: 'paid', present_by: '2026-12-20', shipments: ship({ submissions: { status: 'paid' } }) },
      { shipment_id: 'withdrawn', present_by: null, shipments: ship() },
      { shipment_id: 'withdrawn', present_by: '2026-12-20', shipments: ship() },
    ];
    const open = { shipment_id: 'open-account', status: 'preparing', present_by: '2026-12-24', invoice_amount: 1, shipments: ship({ lc_id: null }), payments: [] };
    expect(toPresentations(verdicts, [open]).map((p) => [p.shipment_id, p.present_by])).toEqual([
      ['a', '2026-12-20'],
      ['open-account', '2026-12-24'],
    ]);
  });

  it('asks about a silent bank after seven days and about late payments', () => {
    const row = { shipment_id: 's', present_by: null, currency: 'USD', invoice_amount: '1000.00', shipments: ship() };
    const run = (sub: object) =>
      computeCompanyAlerts({
        companyId: 'c', lcs: [], bonds: [], shipments: [], now: new Date('2026-12-20T03:00:00Z'),
        submissions: toSubmissionAlerts([{ ...row, payment_due: null, sent_on: null, payments: [], ...sub }]),
      });
    expect(run({ status: 'sent_to_bank', sent_on: '2026-12-14' })).toEqual([]);
    expect(run({ status: 'sent_to_bank', sent_on: '2026-12-13' })[0].kind).toBe('bank_silent');
    expect(run({ status: 'accepted', payment_due: '2026-12-20' })).toEqual([]);
    const [late] = run({ status: 'part_paid', payment_due: '2026-12-19', payments: [{ amount: '400.00', bank_charges: '25.00' }] });
    expect(late.kind).toBe('payment_overdue');
    expect(late.message).toContain('USD 575.00');
  });
});
