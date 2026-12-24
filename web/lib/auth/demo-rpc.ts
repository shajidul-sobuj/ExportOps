/** In-memory versions of the 0021 database functions, for demo mode only. */
type Row = Record<string, unknown>;
type Store = Record<string, Row[]>;
type RpcResult = { data: unknown; error: { code: string; message: string } | null };

const refuse = (code: string, message: string): RpcResult => ({ data: null, error: { code, message } });
const cents = (v: unknown) => Math.round(Number(v ?? 0) * 100);
const uuid = () => globalThis.crypto.randomUUID();

/** Undefined when `fn` is not one of the order-to-payment functions. */
export function runDemoTradeRpc(store: Store, fn: string, p: Row): RpcResult | undefined {
  const now = new Date().toISOString();
  const table = (name: string) => (store[name] ??= []);

  if (fn === 'record_payment') {
    const s = table('submissions').find((r) => r.id === p.p_submission_id && r.company_id === p.p_company_id);
    if (!s) return refuse('P0002', 'submission not found');
    if (s.status !== 'accepted' && s.status !== 'part_paid') return refuse('23514', 'not accepted');
    const settled =
      table('payments').filter((r) => r.submission_id === s.id).reduce((sum, r) => sum + cents(r.amount) + cents(r.bank_charges), 0) +
      cents(p.p_amount) +
      cents(p.p_bank_charges);
    if (settled > cents(s.invoice_amount)) return refuse('23514', 'receipts exceed the invoice');
    table('payments').unshift({
      id: uuid(), company_id: p.p_company_id, submission_id: s.id, received_on: p.p_received_on,
      amount: p.p_amount, bank_charges: p.p_bank_charges ?? 0, note: p.p_note ?? null, created_at: now,
    });
    s.status = settled >= cents(s.invoice_amount) ? 'paid' : 'part_paid';
    return { data: { ...s }, error: null };
  }

  if (fn === 'save_order') {
    const input = p.p_order as Row;
    const clash = table('orders').some((o) => o.company_id === p.p_company_id && o.po_number === input.po_number && o.id !== p.p_order_id);
    if (clash) return refuse('23505', 'duplicate po');
    let id = p.p_order_id as string | null;
    if (id) {
      const order = table('orders').find((o) => o.id === id && o.company_id === p.p_company_id);
      if (!order) return refuse('P0002', 'order not found');
      Object.assign(order, input, { updated_at: now });
      store.order_lines = table('order_lines').filter((l) => l.order_id !== id);
    } else {
      id = uuid();
      table('orders').unshift({ id, company_id: p.p_company_id, ...input, created_at: now, updated_at: now });
    }
    for (const line of p.p_lines as Row[]) {
      table('order_lines').push({ id: uuid(), company_id: p.p_company_id, order_id: id, ...line });
    }
    return { data: id, error: null };
  }

  if (fn === 'issue_order_documents') {
    const order = table('orders').find((o) => o.id === p.p_order_id && o.company_id === p.p_company_id);
    if (!order) return refuse('P0002', 'order not found');
    const version = table('issued_documents').reduce((max, d) => (d.order_id === order.id ? Math.max(max, Number(d.version)) : max), 0) + 1;
    const issued = (['invoice', 'packing_list'] as const).map((kind) => {
      const values = structuredClone(kind === 'invoice' ? p.p_invoice : p.p_packing_list);
      const documentId = uuid();
      table('documents').unshift({
        id: documentId, company_id: p.p_company_id, shipment_id: order.shipment_id, doc_type: kind, status: 'confirmed',
        original_filename: `${p.p_number} ${kind} v${version}.pdf`, storage_path: `${p.p_company_id}/${documentId}/original.pdf`,
        mime_type: 'application/pdf', size_bytes: 0, page_count: 0, error_message: null, created_at: now, processed_at: now,
      });
      table('extractions').unshift({
        id: uuid(), company_id: p.p_company_id, document_id: documentId, is_current: true, version: 1,
        pipeline: 'generated', model: 'none', raw_json: values, reviewed_json: values, confirmed_at: now, created_at: now,
      });
      const row = {
        id: uuid(), company_id: p.p_company_id, order_id: order.id, shipment_id: order.shipment_id, document_id: documentId,
        kind, number: p.p_number, version, issued_on: p.p_issued_on, frozen_values: values, created_at: now,
      };
      table('issued_documents').unshift(row);
      return { ...row };
    });
    return { data: issued, error: null };
  }
  return undefined;
}
