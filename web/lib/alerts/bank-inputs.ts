import type { AlertComputeInput } from '@/lib/alerts/compute';
import { outstanding } from '@/lib/payments/submission';

type ShipmentRef = {
  reference: string;
  lc_id: string | null;
  submissions?: { status: string } | { status: string }[] | null;
};
const one = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null));

interface VerdictRow {
  shipment_id: string;
  present_by: string | null;
  shipments: ShipmentRef | ShipmentRef[] | null;
}
interface SubmissionQueryRow {
  shipment_id: string;
  status: string;
  sent_on: string | null;
  present_by: string | null;
  payment_due: string | null;
  currency: string;
  invoice_amount: number | string;
  shipments: ShipmentRef | ShipmentRef[] | null;
  payments: { amount: number | string; bank_charges: number | string }[] | null;
}

/**
 * Deadlines still to be met. `verdicts` must be newest first. Submissions without an LC verdict
 * (open account) use the date a person entered.
 */
export function toPresentations(verdicts: unknown[], submissions: unknown[]): NonNullable<AlertComputeInput['presentations']> {
  const tracked = submissions as SubmissionQueryRow[];
  const sent = new Set(tracked.filter((s) => s.status !== 'preparing').map((s) => s.shipment_id));
  const result: NonNullable<AlertComputeInput['presentations']> = [];
  const seen = new Set<string>(sent);
  for (const row of [...(verdicts as VerdictRow[]), ...tracked]) {
    const ship = one(row.shipments);
    if (seen.has(row.shipment_id) || !ship) continue;
    // Anything past "preparing" has already reached the bank, paid ones included.
    const tracking = one(ship.submissions);
    if (tracking && tracking.status !== 'preparing') continue;
    if (!row.present_by && 'invoice_amount' in row) continue;
    seen.add(row.shipment_id);
    if (row.present_by) {
      result.push({ shipment_id: row.shipment_id, reference: ship.reference, lc_id: ship.lc_id, present_by: row.present_by });
    }
  }
  return result;
}

export function toSubmissionAlerts(submissions: unknown[]): NonNullable<AlertComputeInput['submissions']> {
  return (submissions as SubmissionQueryRow[]).map((s) => ({
    shipment_id: s.shipment_id,
    reference: one(s.shipments)?.reference ?? '',
    status: s.status,
    sent_on: s.sent_on,
    payment_due: s.payment_due,
    currency: s.currency,
    outstanding: outstanding({
      invoice_amount: Number(s.invoice_amount),
      payments: (s.payments ?? []).map((p) => ({
        id: '', received_on: '', note: null, amount: Number(p.amount), bank_charges: Number(p.bank_charges),
      })),
    }),
  }));
}
