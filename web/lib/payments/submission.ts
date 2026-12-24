export const SUBMISSION_STATUSES = ['preparing', 'sent_to_bank', 'discrepancy', 'accepted', 'part_paid', 'paid'] as const;
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

/** Moves a person records by hand. part_paid and paid only ever follow from recorded receipts. */
export const MANUAL_MOVES: Record<SubmissionStatus, readonly SubmissionStatus[]> = {
  preparing: ['sent_to_bank'],
  sent_to_bank: ['discrepancy', 'accepted'],
  discrepancy: ['accepted'],
  accepted: [],
  part_paid: [],
  paid: [],
};

export interface SubmissionRow {
  id: string;
  shipment_id: string;
  reference: string;
  buyer_name: string | null;
  bank_name: string | null;
  status: SubmissionStatus;
  exp_number: string | null;
  bank_reference: string | null;
  currency: string;
  invoice_amount: number;
  present_by: string | null;
  sent_on: string | null;
  discrepancy_reason: string | null;
  accepted_on: string | null;
  payment_due: string | null;
  override_reason: string | null;
  payments: { id: string; received_on: string; amount: number; bank_charges: number; note: string | null }[];
}

const toCents = (n: number) => Math.round(n * 100);

/** Invoice amount still not covered by receipts and recorded deductions. */
export function outstanding(s: Pick<SubmissionRow, 'invoice_amount' | 'payments'>): number {
  const settled = s.payments.reduce((sum, p) => sum + toCents(p.amount) + toCents(p.bank_charges), 0);
  return (toCents(s.invoice_amount) - settled) / 100;
}

export function isOverdue(s: Pick<SubmissionRow, 'status' | 'payment_due'>, today: string): boolean {
  return (s.status === 'accepted' || s.status === 'part_paid') && Boolean(s.payment_due && s.payment_due < today);
}

export interface MoneyTotals {
  currency: string;
  waiting: number;
  overdue: number;
  received: number;
}

/** Totals per group and currency. Currencies are never added together. */
export function totalsBy(
  rows: SubmissionRow[],
  today: string,
  groupOf: (s: SubmissionRow) => string
): (MoneyTotals & { group: string })[] {
  const map = new Map<string, MoneyTotals & { group: string }>();
  for (const s of rows) {
    if (s.status === 'preparing') continue;
    const group = groupOf(s);
    const key = JSON.stringify([group, s.currency]);
    const t = map.get(key) ?? { group, currency: s.currency, waiting: 0, overdue: 0, received: 0 };
    const field = isOverdue(s, today) ? 'overdue' : 'waiting';
    t[field] = (toCents(t[field]) + toCents(outstanding(s))) / 100;
    t.received = s.payments.reduce((sum, p) => sum + toCents(p.amount), toCents(t.received)) / 100;
    map.set(key, t);
  }
  return [...map.values()].sort((a, b) => a.group.localeCompare(b.group) || a.currency.localeCompare(b.currency));
}

/** Average days from sending to the last receipt, per buyer, over fully paid submissions only. */
export function daysToPayment(rows: SubmissionRow[]): Map<string, { days: number; count: number }> {
  const byBuyer = new Map<string, number[]>();
  for (const s of rows) {
    if (s.status !== 'paid' || !s.sent_on || s.payments.length === 0) continue;
    const last = s.payments.map((p) => p.received_on).sort().at(-1) as string;
    const days = Math.round((Date.parse(last) - Date.parse(s.sent_on)) / 86_400_000);
    const buyer = s.buyer_name ?? '';
    byBuyer.set(buyer, [...(byBuyer.get(buyer) ?? []), days]);
  }
  return new Map(
    [...byBuyer].map(([buyer, d]) => [buyer, { days: Math.round(d.reduce((a, b) => a + b, 0) / d.length), count: d.length }])
  );
}
