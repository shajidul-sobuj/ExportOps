import type { MessageKey } from '@/lib/i18n/translations';
import { RULE_IDS } from '@/lib/discrepancies/rule-catalogue';

/** Message keys for the "Why this rule?" help of a rule id, or null for unknown ids. */
export function ruleHelpKeys(ruleId: string): { why: MessageKey; fix: MessageKey } | null {
  if (!RULE_IDS.includes(ruleId)) return null;
  return { why: `rule.${ruleId}.why` as MessageKey, fix: `rule.${ruleId}.fix` as MessageKey };
}

/** Short English rule names for the public Help catalogue (IMPLEMENTATION.md §8, worker/app/rules). */
export const RULE_TITLES: Record<string, string> = {
  R01: 'Currency mismatch',
  R02: 'Invoice amount above LC limit',
  R03: 'Cumulative LC use above limit',
  R04: 'Invoice after LC expiry',
  R05: 'Shipment after latest shipment date',
  R06: 'Invoice before LC issue',
  R07: 'Beneficiary vs seller',
  R08: 'Applicant vs buyer',
  R09: 'LC number mismatch',
  R10: 'Incoterm mismatch',
  R11: 'Port mismatch',
  R12: 'Invoice number mismatch',
  R13: 'Quantity mismatch',
  R14: 'PO numbers differ',
  R15: 'Consignee vs buyer',
  R16: 'Invoice lines do not sum to total',
  R17: 'Line arithmetic',
  R18: 'Line quantities do not sum to total',
  R19: 'Packing totals',
  R20: 'Gross below net weight',
  R21: 'Missing required document',
  R22: 'Date sanity',
  R23: 'Partial shipment',
  R24: 'B/L after latest shipment date',
  R25: 'B/L port mismatch',
  R26: 'B/L vs packing list totals',
  R27: 'B/L not clean or wrong LC',
  R28: 'UD validity and LC match',
};
