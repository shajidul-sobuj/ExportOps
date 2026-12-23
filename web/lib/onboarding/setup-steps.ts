import type { MessageKey } from '@/lib/i18n/translations';

/**
 * First-run checklist (PRODUCTION_PLAN Phase C): the path a new company walks
 * to its first bank-ready shipment. Derived from data the dashboard already
 * loads, so progress is per company and needs no extra storage.
 */
export interface SetupShipment {
  id: string;
  status: string;
  documents: { doc_type?: string | null; status?: string | null }[];
}

export interface SetupInput {
  lcCount: number;
  shipments: SetupShipment[];
  openErrorsByShipment: Map<string, number>;
  memberCount: number;
}

export interface SetupStepDef {
  key: MessageKey;
  href: string;
  done: boolean;
}

const CORE = ['invoice', 'packing_list'] as const;
const BANK_READY = new Set(['ready_to_ship', 'shipped', 'closed']);

function has(docs: SetupShipment['documents'], status?: string) {
  return CORE.every((type) => docs.some((d) => d.doc_type === type && (!status || d.status === status)));
}

export const SETUP_DISMISSED_COOKIE = 'exportops-setup-dismissed';

export function isSetupChecklistDismissed(
  cookieValue: string | undefined | null,
  companyId: string
): boolean {
  if (!cookieValue || !companyId) return false;
  return cookieValue
    .split(',')
    .map((id) => decodeURIComponent(id.trim()))
    .includes(companyId);
}

export function appendDismissedCompany(
  cookieValue: string | undefined | null,
  companyId: string
): string {
  const existing = (cookieValue ?? '')
    .split(',')
    .map((id) => decodeURIComponent(id.trim()))
    .filter(Boolean);
  if (!existing.includes(companyId)) existing.push(companyId);
  return existing.map((id) => encodeURIComponent(id)).join(',');
}

export function buildSetupSteps(input: SetupInput): SetupStepDef[] {
  const { shipments, openErrorsByShipment } = input;
  const uploaded = shipments.find((s) => has(s.documents));
  const confirmed = shipments.find((s) => has(s.documents, 'confirmed'));
  const clean = shipments.find((s) => has(s.documents, 'confirmed') && (openErrorsByShipment.get(s.id) ?? 0) === 0);
  const ready = shipments.find((s) => BANK_READY.has(s.status));
  // Point each open step at the shipment furthest along, so one click continues the work.
  const focus = clean ?? confirmed ?? uploaded ?? shipments[0];
  const shipHref = (suffix = '') => (focus ? `/shipments/${focus.id}${suffix}` : '/shipments/new');

  return [
    { key: 'setup.step_lc', href: '/bonds', done: input.lcCount > 0 },
    { key: 'setup.step_shipment', href: '/shipments/new', done: shipments.length > 0 },
    { key: 'setup.step_upload', href: shipHref('?tab=documents'), done: Boolean(uploaded) },
    { key: 'setup.step_review', href: shipHref('?tab=documents'), done: Boolean(confirmed) },
    { key: 'setup.step_resolve', href: shipHref('?tab=discrepancies'), done: Boolean(clean) },
    { key: 'setup.step_bank_pack', href: ready ? `/shipments/${ready.id}/report` : shipHref(), done: Boolean(ready) },
    { key: 'setup.step_invite', href: '/settings#members', done: input.memberCount > 1 },
  ];
}
