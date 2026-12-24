import { daysUntilDhaka, formatDhakaDate, formatMoney } from '@/lib/format';

export type AlertKind =
  | 'lc_expiry'
  | 'latest_shipment'
  | 'presentation_due'
  | 'bank_silent'
  | 'payment_overdue'
  | 'bond_expiry'
  | 'bond_low'
  | 'doc_missing'
  | 'errors_open';

export interface ComputedAlert {
  company_id: string;
  kind: AlertKind;
  severity: 'error' | 'warning' | 'info';
  shipment_id: string | null;
  lc_id: string | null;
  bond_entry_id: string | null;
  due_date: string | null;
  message: string;
  dedupe_key: string;
}

export interface AlertComputeInput {
  companyId: string;
  lcs: {
    id: string;
    lc_number: string;
    expiry_date: string | null;
    latest_shipment_date: string | null;
    status: string;
  }[];
  bonds: {
    id: string;
    kind: string;
    reference_no: string;
    allowed_qty: number;
    remaining: number;
    unit: string;
    expiry_date: string | null;
    status: string;
  }[];
  shipments: {
    id: string;
    reference: string;
    lc_id: string | null;
    status: string;
    planned_ship_date: string | null;
    missing_required_docs: string[];
    open_error_count: number;
  }[];
  /** Shipments whose papers may still have to reach the bank, with the deadline from the last bank verdict. */
  presentations?: { shipment_id: string; reference: string; lc_id: string | null; present_by: string }[];
  /** Presentations already with the bank. */
  submissions?: {
    shipment_id: string;
    reference: string;
    status: string;
    sent_on: string | null;
    payment_due: string | null;
    currency: string;
    outstanding: number;
  }[];
  now?: Date;
}

/** UCP 600 14(c) default when the LC does not state a period. Mirrors the worker's R22. */
export const DEFAULT_PRESENTATION_DAYS = 21;
export const MAX_PRESENTATION_DAYS = 365;

/** Days without an answer from the bank before we ask about it. */
export const BANK_ANSWER_DAYS = 7;

export function thresholdBucket(daysLeft: number | null): 14 | 7 | 3 | 1 | 0 | null {
  if (daysLeft === null || daysLeft > 14) return null;
  if (daysLeft <= 0) return 0;
  if (daysLeft <= 1) return 1;
  if (daysLeft <= 3) return 3;
  if (daysLeft <= 7) return 7;
  return 14;
}

export function isoWeekKey(now: Date = new Date()): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function severityForBucket(bucket: 14 | 7 | 3 | 1 | 0): 'error' | 'warning' {
  return bucket <= 3 ? 'error' : 'warning';
}

export function computeCompanyAlerts(input: AlertComputeInput): ComputedAlert[] {
  const now = input.now ?? new Date();
  const alerts: ComputedAlert[] = [];
  const lcById = new Map(input.lcs.map((l) => [l.id, l]));
  const weekKey = isoWeekKey(now);

  // 1. lc_expiry
  for (const lc of input.lcs) {
    if (lc.status !== 'open' || !lc.expiry_date) continue;
    const days = daysUntilDhaka(lc.expiry_date, now);
    const bucket = thresholdBucket(days);
    if (bucket === null) continue;
    alerts.push({
      company_id: input.companyId,
      kind: 'lc_expiry',
      severity: severityForBucket(bucket),
      shipment_id: null,
      lc_id: lc.id,
      bond_entry_id: null,
      due_date: lc.expiry_date,
      message:
        bucket === 0
          ? `LC ${lc.lc_number} expired on ${formatDhakaDate(lc.expiry_date)}.`
          : `LC ${lc.lc_number} expires in ${days} day(s) (${formatDhakaDate(lc.expiry_date)}).`,
      dedupe_key: `lc_expiry:${lc.id}:${bucket}`,
    });
  }

  // 2. latest_shipment, doc_missing, errors_open
  for (const ship of input.shipments) {
    if (ship.status === 'shipped' || ship.status === 'closed') continue;

    if (ship.lc_id) {
      const lc = lcById.get(ship.lc_id);
      if (lc?.latest_shipment_date) {
        const days = daysUntilDhaka(lc.latest_shipment_date, now);
        const bucket = thresholdBucket(days);
        if (bucket !== null) {
          alerts.push({
            company_id: input.companyId,
            kind: 'latest_shipment',
            severity: severityForBucket(bucket),
            shipment_id: ship.id,
            lc_id: lc.id,
            bond_entry_id: null,
            due_date: lc.latest_shipment_date,
            message:
              bucket === 0
                ? `Shipment ${ship.reference} passed LC ${lc.lc_number} latest shipment date (${formatDhakaDate(lc.latest_shipment_date)}).`
                : `LC ${lc.lc_number} latest shipment date for ${ship.reference} is in ${days} day(s) (${formatDhakaDate(lc.latest_shipment_date)}).`,
            dedupe_key: `latest_shipment:${ship.id}:${bucket}`,
          });
        }
      }
    }

    const plannedDays = daysUntilDhaka(ship.planned_ship_date, now);
    if (ship.planned_ship_date && plannedDays !== null && plannedDays <= 7) {
      if (ship.missing_required_docs.length > 0) {
        alerts.push({
          company_id: input.companyId,
          kind: 'doc_missing',
          severity: plannedDays <= 3 ? 'error' : 'warning',
          shipment_id: ship.id,
          lc_id: ship.lc_id,
          bond_entry_id: null,
          due_date: ship.planned_ship_date,
          message: `Shipment ${ship.reference} (planned ${formatDhakaDate(ship.planned_ship_date)}) is missing: ${ship.missing_required_docs.join(', ')}.`,
          dedupe_key: `doc_missing:${ship.id}:${ship.planned_ship_date}`,
        });
      }

      if (ship.open_error_count > 0) {
        alerts.push({
          company_id: input.companyId,
          kind: 'errors_open',
          severity: 'error',
          shipment_id: ship.id,
          lc_id: ship.lc_id,
          bond_entry_id: null,
          due_date: ship.planned_ship_date,
          message: `Shipment ${ship.reference} has ${ship.open_error_count} open error finding(s) ahead of ${formatDhakaDate(ship.planned_ship_date)}.`,
          dedupe_key: `errors_open:${ship.id}:${weekKey}`,
        });
      }
    }
  }

  // presentation_due: last day to present documents to the bank
  for (const p of input.presentations ?? []) {
    const days = daysUntilDhaka(p.present_by, now);
    if (days === null) continue;
    // The deadline day itself is still in time, so only a negative count is "passed".
    const bucket = days < 0 ? 0 : thresholdBucket(Math.max(days, 1));
    if (bucket === null) continue;
    alerts.push({
      company_id: input.companyId,
      kind: 'presentation_due',
      severity: severityForBucket(bucket),
      shipment_id: p.shipment_id,
      lc_id: p.lc_id,
      bond_entry_id: null,
      due_date: p.present_by,
      message:
        bucket === 0
          ? `${p.reference}: the last day to present documents was ${formatDhakaDate(p.present_by)}.`
          : `${p.reference}: ${days} day(s) left to present to the bank (${formatDhakaDate(p.present_by)}).`,
      dedupe_key: `presentation_due:${p.shipment_id}:${p.present_by}:${bucket}`,
    });
  }

  // bank_silent & payment_overdue: money that should be moving but is not
  for (const s of input.submissions ?? []) {
    const base = { company_id: input.companyId, shipment_id: s.shipment_id, lc_id: null, bond_entry_id: null };
    const sentDays = daysUntilDhaka(s.sent_on, now);
    if (s.status === 'sent_to_bank' && sentDays !== null && sentDays <= -BANK_ANSWER_DAYS) {
      alerts.push({
        ...base,
        kind: 'bank_silent',
        severity: 'warning',
        due_date: null,
        message: `${s.reference}: sent to the bank ${-sentDays} days ago with no answer recorded.`,
        dedupe_key: `bank_silent:${s.shipment_id}:${weekKey}`,
      });
    }
    const dueDays = daysUntilDhaka(s.payment_due, now);
    if ((s.status === 'accepted' || s.status === 'part_paid') && dueDays !== null && dueDays < 0) {
      alerts.push({
        ...base,
        kind: 'payment_overdue',
        severity: 'error',
        due_date: s.payment_due,
        message: `${s.reference}: ${formatMoney(s.outstanding, s.currency)} was due on ${formatDhakaDate(s.payment_due)} and is not fully paid.`,
        dedupe_key: `payment_overdue:${s.shipment_id}:${weekKey}`,
      });
    }
  }

  // 3. bond_expiry & bond_low
  for (const bond of input.bonds) {
    if (bond.status !== 'open') continue;

    if (bond.expiry_date) {
      const days = daysUntilDhaka(bond.expiry_date, now);
      const bucket = thresholdBucket(days);
      if (bucket !== null) {
        alerts.push({
          company_id: input.companyId,
          kind: 'bond_expiry',
          severity: severityForBucket(bucket),
          shipment_id: null,
          lc_id: null,
          bond_entry_id: bond.id,
          due_date: bond.expiry_date,
          message:
            bucket === 0
              ? `${bond.kind.toUpperCase()} ${bond.reference_no} expired on ${formatDhakaDate(bond.expiry_date)}.`
              : `${bond.kind.toUpperCase()} ${bond.reference_no} expires in ${days} day(s) (${formatDhakaDate(bond.expiry_date)}).`,
          dedupe_key: `bond_expiry:${bond.id}:${bucket}`,
        });
      }
    }

    if (bond.allowed_qty > 0) {
      if (bond.remaining <= 0) {
        alerts.push({
          company_id: input.companyId,
          kind: 'bond_low',
          severity: 'error',
          shipment_id: null,
          lc_id: null,
          bond_entry_id: bond.id,
          due_date: bond.expiry_date,
          message: `${bond.kind.toUpperCase()} ${bond.reference_no} has no remaining balance (${bond.remaining} ${bond.unit}).`,
          dedupe_key: `bond_low:${bond.id}:0`,
        });
      } else if (bond.remaining <= bond.allowed_qty * 0.1) {
        alerts.push({
          company_id: input.companyId,
          kind: 'bond_low',
          severity: 'warning',
          shipment_id: null,
          lc_id: null,
          bond_entry_id: bond.id,
          due_date: bond.expiry_date,
          message: `${bond.kind.toUpperCase()} ${bond.reference_no} is below 10% remaining (${bond.remaining} ${bond.unit} left).`,
          dedupe_key: `bond_low:${bond.id}:10`,
        });
      }
    }
  }

  return alerts;
}
