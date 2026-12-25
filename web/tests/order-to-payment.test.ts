import { readFileSync } from 'fs';
import path from 'path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

/** End to end on the demo client: real routes, real builders, in-memory tables. */
const mocks = vi.hoisted(() => ({ requireCompanyAuth: vi.fn(), createClient: vi.fn(), writeAuditLog: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({ createClient: mocks.createClient }));
vi.mock('@/lib/auth/tenancy', () => ({ requireCompanyAuth: mocks.requireCompanyAuth, writeAuditLog: mocks.writeAuditLog }));

import { DELETE as deleteRow, PATCH as patchRow } from '@/app/api/requirements/[id]/route';
import { POST as addRow } from '@/app/api/shipments/[id]/requirements/route';
import { POST as createOrder } from '@/app/api/orders/route';
import { PUT as updateOrder } from '@/app/api/orders/[id]/route';
import { POST as issueOrder } from '@/app/api/orders/[id]/issue/route';
import { PATCH as patchShipment } from '@/app/api/shipments/[id]/route';
import { POST as confirmDocument } from '@/app/api/documents/[id]/confirm/route';
import { POST as reopenDocument } from '@/app/api/documents/[id]/reopen/route';
import { POST as createSubmission } from '@/app/api/submissions/route';
import { PATCH as moveSubmission } from '@/app/api/submissions/[id]/route';
import { POST as addPayment } from '@/app/api/submissions/[id]/payments/route';
import { DEMO_COMPANY_ID, DEMO_USER_ID } from '@/lib/auth/demo';
import { createDemoSupabaseClient, resetDemoTables } from '@/lib/auth/demo-client';
import { buildTotals, lineCents, OrderDocsError, type OrderLine } from '@/lib/orders/build-docs';
import { parseOrderLines } from '@/lib/orders/parse-lines';
import { checkBankGate } from '@/lib/payments/bank-gate';
import { daysToPayment, totalsBy, type SubmissionRow } from '@/lib/payments/submission';
import { runDemoChecks } from '@/lib/shipments/demo-checks';
import { lcVerdict, type VerdictInput } from '@/lib/shipments/verdict';

const SHIP_CLEAN = '00000000-0000-4000-8000-000000000301';
const LC = '00000000-0000-4000-8000-000000000201';
const client = createDemoSupabaseClient(null, 'order-to-payment-test');

type Handler = (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => Promise<Response>;
async function call(handler: Handler, body: unknown, id = '') {
  const res = await handler(
    new NextRequest('http://localhost/x', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    { params: Promise.resolve({ id }) }
  );
  return { status: res.status, json: await res.json() };
}
const signIn = (role: 'owner' | 'member') =>
  mocks.requireCompanyAuth.mockResolvedValue({
    ok: true,
    ctx: { user: { id: DEMO_USER_ID }, activeCompany: { id: DEMO_COMPANY_ID, name: 'Sample Garments Ltd', legal_name: null }, role, isDemoMode: true },
  });
const table = async (name: string) => (await client.from(name).select('*').eq('company_id', DEMO_COMPANY_ID)).data as Record<string, unknown>[];

beforeEach(() => {
  vi.clearAllMocks();
  mocks.createClient.mockResolvedValue(client);
  signIn('owner');
});

describe('LC verdict', () => {
  const file = path.resolve(__dirname, '../../worker/tests/fixtures/verdict_cases.json');
  const fixture = JSON.parse(readFileSync(file, 'utf8')) as {
    today: string;
    base: VerdictInput;
    cases: { name: string; set?: Record<string, unknown>; ship: string; bank: string; present_by?: string | null }[];
  };
  it.each(fixture.cases)('matches the worker: $name', (c) => {
    const data = structuredClone(fixture.base) as unknown as Record<string, unknown>;
    for (const [key, value] of Object.entries(c.set ?? {})) {
      const parts = key.split('.');
      const last = parts.pop() as string;
      const node = parts.reduce<Record<string, unknown>>((n, k) => n[k] as Record<string, unknown>, data);
      node[last] = value ?? undefined;
      if (value === null && parts.length === 0) node[last] = null;
    }
    for (const stage of ['ship', 'bank'] as const) {
      const v = lcVerdict(stage, data as unknown as VerdictInput, fixture.today);
      expect(v.result, v.reasons.join(' ')).toBe(c[stage]);
      if (c.present_by !== undefined) expect(v.present_by).toBe(c.present_by);
    }
  });
});

describe('order lines', () => {
  const line = (o: Partial<OrderLine> = {}): OrderLine => ({
    style_number: 'S1', color: null, size: null, hs_code: null, quantity: 100, unit_price: 2.5, pcs_per_carton: 50, net_kg_per_carton: 9.5, gross_kg_per_carton: 10, ...o,
  });

  it('keeps cents exact and numbers cartons across lines', () => {
    expect(lineCents(1, 1.005)).toBe(101); // 1.005 * 100 is 100.49999 in floating point
    const t = buildTotals([line(), line({ style_number: 'S2', quantity: 60, pcs_per_carton: 20, unit_price: 1.1111 })]);
    expect(t).toMatchObject({ total_quantity: 160, total_cartons: 5, total_amount: 316.67, net_weight_kg: 47.5, gross_weight_kg: 50 });
    expect(t.cartonLines.map((l) => [l.carton_from, l.carton_to])).toEqual([[1, 2], [3, 5]]);
    expect(t.cartonLines.reduce((s, l) => s + l.amount, 0)).toBeCloseTo(t.total_amount, 9);
  });

  it('refuses to guess part cartons, missing weights or an empty order', () => {
    for (const bad of [[line({ quantity: 101 })], [line({ net_kg_per_carton: null })], [line({ pcs_per_carton: null })], [line({ gross_kg_per_carton: 1 })], []]) {
      expect(() => buildTotals(bad)).toThrow(OrderDocsError);
    }
  });

  it('reads Excel paste and CSV, in any column order', () => {
    const excel = parseOrderLines('Style No.\tQty\tUnit Price\tColour\nST-1\t1,200\t2.35\tনীল\r\nST-2\t50\t3\t\n');
    expect(excel.errors).toEqual([]);
    expect(excel.lines).toMatchObject([{ style_number: 'ST-1', quantity: 1200, unit_price: 2.35, color: 'নীল', pcs_per_carton: null }, { style_number: 'ST-2', quantity: 50, color: null }]);
    expect(parseOrderLines('ST-1,"Navy, dark",M,6109.10,100,2.5,50,9.5,10').lines[0]).toMatchObject({ color: 'Navy, dark', gross_kg_per_carton: 10 });
  });

  it('reports bad cells by row instead of guessing', () => {
    expect(parseOrderLines('style,qty,price\nA,10.5,1\nB,ten,1\nC,5,2,50\n,5,1').errors).toEqual(['Row 2: check quantity', 'Row 3: check quantity', 'Row 5: check style_number']);
    expect(parseOrderLines('style\tqty\nA\t1').errors[0]).toMatch(/unit_price/);
    expect(parseOrderLines('A;1;;;10;2,5;;;').errors.length).toBeGreaterThan(0); // decimal comma
  });
});

describe('order to payment, end to end', () => {
  const order = {
    shipment_id: SHIP_CLEAN, lc_id: LC, po_number: 'PO-E2E', buyer_name: 'typed by hand', goods_description: 'Knit tops', currency: 'usd', unit_of_measure: 'PCS',
    lines: [{ style_number: 'S1', quantity: 200, unit_price: 2.5, pcs_per_carton: 50, net_kg_per_carton: 9, gross_kg_per_carton: 10 }],
  };

  it('walks one shipment from order to paid', async () => {
    resetDemoTables('order-to-payment-test');
    const db = createDemoSupabaseClient(null, 'order-to-payment-test');
    mocks.createClient.mockResolvedValue(db);
    const rows = async (name: string) => (await db.from(name).select('*').eq('company_id', DEMO_COMPANY_ID)).data as Record<string, unknown>[];

    // 1. The clean sample passes the ship gate, but the bank still needs a B/L
    expect(await runDemoChecks(db, DEMO_COMPANY_ID, SHIP_CLEAN)).toMatchObject({ ship_gate: 'pass', bank_gate: 'fail', shipment_status: 'ready_to_ship' });

    // 2. Order, then invoice + packing list with matching totals
    const created = await call(createOrder as Handler, order);
    expect(created.status).toBe(201);
    expect((await call(createOrder as Handler, order)).status).toBe(409);
    expect((await call(updateOrder, { ...order, buyer_address: 'Hamburg' }, created.json.id)).status).toBe(200);
    const issued = await call(issueOrder, { number: 'INV-900', issued_on: '2026-12-20' }, created.json.id);
    expect(issued.status, JSON.stringify(issued.json)).toBe(201);
    expect(issued.json.shipment_status).toBe('ready_to_ship');
    const [pl, inv] = (await rows('issued_documents')).map((d) => d.frozen_values as Record<string, unknown>);
    expect(inv).toMatchObject({ lc_number: 'LC-2026-0457', buyer_name: 'Northwind Retail GmbH', total_amount: 500, total_quantity: 200 });
    expect(pl).toMatchObject({ invoice_number: 'INV-900', total_quantity: inv.total_quantity, total_cartons: 4 });
    expect((await call(issueOrder, { number: 'INV-900', issued_on: '2026-12-21' }, created.json.id)).json.issued[0].version).toBe(2);

    // 3. Tracking before the bank gate passes needs an owner and a reason
    expect((await call(createSubmission as Handler, { shipment_id: SHIP_CLEAN })).status).toBe(409);
    signIn('member');
    expect((await call(createSubmission as Handler, { shipment_id: SHIP_CLEAN, override_reason: 'sent on collection' })).status).toBe(403);
    signIn('owner');
    const sub = await call(createSubmission as Handler, { shipment_id: SHIP_CLEAN, override_reason: 'sent on collection' });
    expect(sub.status, JSON.stringify(sub.json)).toBe(201);
    expect(sub.json.submission).toMatchObject({ invoice_amount: 500, currency: 'USD', bank_name: 'BRAC Bank PLC, Dhaka' });
    expect((await call(createSubmission as Handler, { shipment_id: SHIP_CLEAN, override_reason: 'again' })).status).toBe(409);

    // 4. Only the allowed moves, each with what it needs
    const id = sub.json.submission.id as string;
    expect((await call(moveSubmission, { to: 'accepted', accepted_on: '2026-12-22', payment_due: '2027-01-22' }, id)).status).toBe(409);
    expect((await call(moveSubmission, { to: 'paid' }, id)).status).toBe(400);
    expect((await call(moveSubmission, { to: 'sent_to_bank', sent_on: '2026-12-21', bank_reference: ' ' }, id)).status).toBe(400);
    expect((await call(moveSubmission, { to: 'sent_to_bank', sent_on: '2026-12-21', bank_reference: 'BR-1' }, id)).status).toBe(200);
    expect((await call(addPayment, { received_on: '2026-12-22', amount: 1 }, id)).status).toBe(409);
    expect((await call(moveSubmission, { to: 'discrepancy', discrepancy_reason: 'Late presentation' }, id)).status).toBe(200);
    expect((await call(moveSubmission, { to: 'accepted', accepted_on: '2026-12-22', payment_due: '2026-12-01' }, id)).status).toBe(400);
    expect((await call(moveSubmission, { to: 'accepted', accepted_on: '2026-12-22', payment_due: '2027-01-22' }, id)).status).toBe(200);

    // The LC cannot be swapped out from under a tracked presentation
    expect((await call(patchShipment, { lc_id: null }, SHIP_CLEAN)).status).toBe(409);

    // 5. Paid only when receipts plus charges reach the invoice amount
    expect((await call(addPayment, { received_on: '2027-01-10', amount: 200 }, id)).json.submission.status).toBe('part_paid');
    expect((await call(addPayment, { received_on: '2027-01-20', amount: 300.01 }, id)).status).toBe(409);
    expect((await call(addPayment, { received_on: '2027-01-20', amount: 275.5, bank_charges: 24.5 }, id)).json.submission.status).toBe('paid');
  });
});

describe('LC rules cannot be side-stepped', () => {
  let db: ReturnType<typeof createDemoSupabaseClient>;
  beforeEach(() => {
    resetDemoTables('side-step');
    db = createDemoSupabaseClient(null, 'side-step');
    mocks.createClient.mockResolvedValue(db);
  });

  it('only an owner can unlink the LC or choose the open-account rules', async () => {
    signIn('member');
    expect((await call(patchShipment, { lc_id: null }, SHIP_CLEAN)).status).toBe(403);
    await db.from('shipments').update({ lc_id: null, status: 'in_progress' }).eq('id', SHIP_CLEAN);
    // No LC is not the same as open account, and a member cannot declare it
    expect((await call(patchShipment, { open_account: true }, SHIP_CLEAN)).status).toBe(403);
    expect((await call(patchShipment, { status: 'shipped' }, SHIP_CLEAN)).json.error.code).toBe('lc_not_linked');
    expect((await call(createSubmission as Handler, { shipment_id: SHIP_CLEAN })).status).toBe(409);
    expect((await call(createSubmission as Handler, { shipment_id: SHIP_CLEAN, override_reason: 'please' })).status).toBe(403);
    signIn('owner');
    expect((await call(patchShipment, { open_account: true }, SHIP_CLEAN)).status).toBe(200);
    // Open findings still block it
    const finding = { id: 'f-open', company_id: DEMO_COMPANY_ID, shipment_id: SHIP_CLEAN, rule_id: 'R13', severity: 'error', title: 'x', status: 'open' };
    await db.from('discrepancies').insert(finding);
    expect((await call(createSubmission as Handler, { shipment_id: SHIP_CLEAN })).status).toBe(409);
    await db.from('discrepancies').delete().eq('id', 'f-open');
    signIn('member');
    expect((await call(createSubmission as Handler, { shipment_id: SHIP_CLEAN })).status).toBe(201);
  });

  it('an override covers only the result it was given for', async () => {
    const sub = await call(createSubmission as Handler, { shipment_id: SHIP_CLEAN, override_reason: 'B/L follows' });
    const send = { to: 'sent_to_bank', sent_on: '2026-12-21', bank_reference: 'BR-1' };
    const finding = { id: 'f-new', company_id: DEMO_COMPANY_ID, shipment_id: SHIP_CLEAN, rule_id: 'R02', severity: 'error', title: 'Amount above LC', status: 'open' };
    await db.from('discrepancies').insert(finding);
    signIn('member');
    expect((await call(moveSubmission, send, sub.json.submission.id)).status).toBe(409);
    await db.from('discrepancies').delete().eq('id', 'f-new');
    expect((await call(moveSubmission, send, sub.json.submission.id)).status).toBe(200);
  });

  it('treats an unreadable verdict as unreachable, never as clear', async () => {
    const broken = { from: (name: string) => (name === 'lc_verdicts' ? failing : db.from(name)) };
    const failing: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'order', 'limit', 'delete', 'insert']) failing[m] = () => failing;
    failing.maybeSingle = async () => ({ data: null, error: { message: 'timeout' } });
    const auth = { activeCompany: { id: DEMO_COMPANY_ID }, isDemoMode: true };
    expect((await checkBankGate(broken as never, auth, { id: SHIP_CLEAN, lc_id: null, open_account: true })).state).toBe('unreachable');
  });

  it('judges the bank gate again when the papers are sent', async () => {
    const id = globalThis.crypto.randomUUID();
    const row = { id, company_id: DEMO_COMPANY_ID, shipment_id: SHIP_CLEAN, status: 'preparing', currency: 'USD', invoice_amount: 1, override_reason: null };
    await db.from('submissions').insert(row); // opened by an earlier pass that no longer holds
    const send = { to: 'sent_to_bank', sent_on: '2026-12-21', bank_reference: 'BR-1' };
    signIn('member');
    expect((await call(moveSubmission, { ...send, override_reason: 'please' }, id)).status).toBe(409);
    signIn('owner');
    expect((await call(moveSubmission, send, id)).json.error.code).toBe('bank_gate_not_passed');
    const sent = await call(moveSubmission, { ...send, override_reason: 'Buyer accepts late B/L' }, id);
    expect(sent.json.submission).toMatchObject({ status: 'sent_to_bank', override_reason: 'Buyer accepts late B/L' });
  });

  it('refuses to edit or reopen a document issued from an order', async () => {
    const invoice = '00000000-0000-4000-8000-000000000502';
    await db.from('issued_documents').insert({ company_id: DEMO_COMPANY_ID, document_id: invoice, kind: 'invoice', version: 1 });
    expect((await call(reopenDocument, undefined, invoice)).json.error.code).toBe('issued_document');
    expect((await call(confirmDocument, { reviewed_json: {} }, invoice)).json.error.code).toBe('issued_document');
  });
});

describe('LC checklist API', () => {
  it('only owners waive, documents need a file, conditions need a tick', async () => {
    await runDemoChecks(client, DEMO_COMPANY_ID, SHIP_CLEAN);
    const bl = (await table('shipment_requirements')).find((r) => r.doc_type === 'bill_of_lading') as { id: string };
    expect((await call(patchRow, { action: 'tick' }, bl.id)).status).toBe(409);
    signIn('member');
    expect((await call(patchRow, { action: 'waive', reason: 'read twice' }, bl.id)).status).toBe(403);
    const added = await call(addRow, { kind: 'condition', label: 'Quote the LC number' }, SHIP_CLEAN);
    expect(added.status).toBe(201);
    const id = added.json.requirement.id as string;
    expect((await call(patchRow, { action: 'tick' }, id)).json.requirement.done_by).toBe(DEMO_USER_ID);
    expect((await call(deleteRow as Handler, undefined, id)).status).toBe(403);
    signIn('owner');
    expect((await call(patchRow, { action: 'waive', reason: 'x' }, bl.id)).status).toBe(400);
    expect((await call(patchRow, { action: 'waive', reason: 'read twice' }, bl.id)).status).toBe(200);
    expect((await call(deleteRow as Handler, undefined, bl.id)).status).toBe(409);
    expect((await call(deleteRow as Handler, undefined, id)).status).toBe(200);
  });

  it('attaches only confirmed "other" files of the same shipment', async () => {
    const added = await call(addRow, { kind: 'document', label: 'Certificate of Origin' }, SHIP_CLEAN);
    const id = added.json.requirement.id as string;
    const invoice = (await table('documents')).find((d) => d.doc_type === 'invoice') as { id: string };
    expect((await call(patchRow, { action: 'attach', document_id: invoice.id }, id)).status).toBe(409);
    const file = { id: globalThis.crypto.randomUUID(), company_id: DEMO_COMPANY_ID, shipment_id: SHIP_CLEAN, doc_type: 'other', status: 'confirmed' };
    await client.from('documents').insert(file);
    expect((await call(patchRow, { action: 'attach', document_id: file.id }, id)).status).toBe(200);
    // Removing the file reopens the row
    await client.from('documents').delete().eq('id', file.id);
    await runDemoChecks(client, DEMO_COMPANY_ID, SHIP_CLEAN);
    expect((await table('shipment_requirements')).find((r) => r.id === id)).toMatchObject({ document_id: null, done_at: null });
  });
});

describe('payment totals', () => {
  const row = (o: Partial<SubmissionRow>): SubmissionRow => ({
    id: 'x', shipment_id: 's', reference: 'R', buyer_name: 'A', bank_name: 'B', status: 'accepted', exp_number: null, bank_reference: null, currency: 'USD',
    invoice_amount: 100, present_by: null, sent_on: '2026-12-01', discrepancy_reason: null, accepted_on: null, payment_due: '2026-12-31', override_reason: null, payments: [], ...o,
  });
  const paid = (amount: number, received_on = '2026-12-11', bank_charges = 0) => ({ id: 'p', received_on, amount, bank_charges, note: null });

  it('separates currencies, waiting and overdue, and ignores what was never sent', () => {
    const rows = [
      row({}),
      row({ payment_due: '2026-12-01', status: 'part_paid', payments: [paid(30.1, '2026-12-11', 0.2)] }),
      row({ currency: 'EUR', status: 'paid', payments: [paid(100)] }),
      row({ status: 'preparing' }),
    ];
    expect(totalsBy(rows, '2026-12-20', (s) => s.buyer_name ?? '')).toEqual([
      { group: 'A', currency: 'EUR', waiting: 0, overdue: 0, received: 100 },
      { group: 'A', currency: 'USD', waiting: 100, overdue: 69.7, received: 30.1 },
    ]);
    expect(daysToPayment(rows).get('A')).toEqual({ days: 10, count: 1 });
  });
});
