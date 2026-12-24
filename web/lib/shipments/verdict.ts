/**
 * TypeScript twin of worker/app/rules/verdict.py, used by demo mode, which has no worker.
 * Both run worker/tests/fixtures/verdict_cases.json; change them together.
 */
import { DEFAULT_PRESENTATION_DAYS, MAX_PRESENTATION_DAYS } from '@/lib/alerts/compute';

export type GateStage = 'ship' | 'bank';
export type GateResult = 'pass' | 'fail' | 'needs_person' | 'cannot_tell';

export interface Verdict {
  result: GateResult;
  reasons: string[];
  present_by: string | null;
}

type Values = Record<string, unknown>;

export interface VerdictInput {
  lc: Values | null;
  docs: Record<string, Values | undefined>;
  requirements: { label: string; kind?: string; stage: string; done: boolean; waived_reason?: string | null }[];
  findings: { title: string; severity: string; status: string; reason?: string | null }[];
}

const NEEDED: Record<string, string[]> = {
  lc: ['lc_number', 'amount', 'currency', 'expiry_date', 'latest_shipment_date'],
  invoice: ['invoice_date', 'total_amount', 'currency', 'lc_number'],
  packing_list: ['total_quantity'],
  bill_of_lading: ['on_board_date', 'port_of_loading', 'port_of_discharge'],
};

const DOC_NAMES: Record<string, string> = {
  lc: 'LC',
  invoice: 'invoice',
  packing_list: 'packing list',
  bill_of_lading: 'bill of lading',
};

const isoDate = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);

export function lcVerdict(stage: GateStage, input: VerdictInput, today: string): Verdict {
  const { lc, docs, requirements, findings } = input;
  if (!lc) return { result: 'cannot_tell', reasons: ['No LC is linked to this shipment.'], present_by: null };

  const fail: string[] = [];
  const unknown: string[] = [];
  const person: string[] = [];

  for (const name of ['lc', 'invoice', 'packing_list', ...(stage === 'bank' ? ['bill_of_lading'] : [])]) {
    const data = name === 'lc' ? lc : docs[name];
    if (!data) {
      unknown.push(`No confirmed ${DOC_NAMES[name]}.`);
      continue;
    }
    for (const field of NEEDED[name]) {
      if (data[field] === null || data[field] === undefined || data[field] === '') {
        unknown.push(`${DOC_NAMES[name]}: ${field.replaceAll('_', ' ')} is blank.`);
      }
    }
  }

  if (!requirements.some((r) => (r.kind ?? 'document') === 'document')) {
    unknown.push('The LC document checklist is empty.');
  }
  for (const r of requirements) {
    if (stage === 'ship' && r.stage === 'bank') continue;
    if (!r.done && !r.waived_reason) fail.push(`Missing: ${r.label}`);
  }

  for (const f of findings) {
    if (f.status === 'resolved') continue;
    if (f.severity === 'error') fail.push(f.title);
    else if (f.severity === 'warning' && !(f.status === 'acknowledged' && f.reason)) person.push(f.title);
  }

  const expiry = isoDate(lc.expiry_date);
  const onBoard = isoDate(docs.bill_of_lading?.on_board_date);
  let presentBy = expiry;
  if (onBoard && expiry) {
    const days = lc.presentation_days === null || lc.presentation_days === undefined ? DEFAULT_PRESENTATION_DAYS : Number(lc.presentation_days);
    if (days >= 0 && days <= MAX_PRESENTATION_DAYS) {
      const last = new Date(Date.parse(`${onBoard}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
      if (last < expiry) presentBy = last;
    } else {
      unknown.push(`Presentation deadline cannot be calculated (${days} days after ${onBoard}).`);
    }
  }
  if (presentBy && today > presentBy) fail.push(`Last day to present was ${presentBy}.`);

  if (fail.length) return { result: 'fail', reasons: [...fail, ...unknown, ...person], present_by: presentBy };
  if (unknown.length) return { result: 'cannot_tell', reasons: [...unknown, ...person], present_by: presentBy };
  if (person.length) return { result: 'needs_person', reasons: person, present_by: presentBy };
  return { result: 'pass', reasons: [], present_by: presentBy };
}
