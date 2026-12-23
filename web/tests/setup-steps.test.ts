import { describe, expect, it } from 'vitest';
import {
  appendDismissedCompany,
  buildSetupSteps,
  isSetupChecklistDismissed,
  type SetupShipment,
} from '@/lib/onboarding/setup-steps';
import { UI_STRINGS } from '@/lib/i18n/translations';

const ship = (id: string, status: string, docs: [string, string][]): SetupShipment => ({
  id,
  status,
  documents: docs.map(([doc_type, s]) => ({ doc_type, status: s })),
});
const done = (steps: ReturnType<typeof buildSetupSteps>) => steps.filter((s) => s.done).map((s) => s.key);

describe('first-run setup checklist', () => {
  it('starts empty for a brand-new company and labels every step in both languages', () => {
    const steps = buildSetupSteps({ lcCount: 0, shipments: [], openErrorsByShipment: new Map(), memberCount: 1 });
    expect(steps).toHaveLength(7);
    expect(done(steps)).toEqual([]);
    expect(steps.find((s) => s.key === 'setup.step_upload')!.href).toBe('/shipments/new');
    for (const s of steps) {
      expect(UI_STRINGS.en[s.key]).toBeTruthy();
      expect(UI_STRINGS.bn[s.key]).toBeTruthy();
    }
  });

  it('needs both invoice and packing list, confirmed, with no open errors', () => {
    const a = ship('a', 'in_progress', [['invoice', 'needs_review'], ['packing_list', 'needs_review']]);
    let steps = buildSetupSteps({ lcCount: 1, shipments: [a], openErrorsByShipment: new Map(), memberCount: 1 });
    expect(done(steps)).toEqual(['setup.step_lc', 'setup.step_shipment', 'setup.step_upload']);
    expect(steps.find((s) => s.key === 'setup.step_review')!.href).toBe('/shipments/a?tab=documents');

    const b = ship('b', 'in_progress', [['invoice', 'confirmed'], ['packing_list', 'confirmed']]);
    steps = buildSetupSteps({ lcCount: 1, shipments: [a, b], openErrorsByShipment: new Map([['b', 2]]), memberCount: 1 });
    expect(done(steps)).toContain('setup.step_review');
    expect(done(steps)).not.toContain('setup.step_resolve');
    expect(steps.find((s) => s.key === 'setup.step_resolve')!.href).toBe('/shipments/b?tab=discrepancies');
  });

  it('completes when a shipment is bank-ready and a teammate joined', () => {
    const c = ship('c', 'ready_to_ship', [['invoice', 'confirmed'], ['packing_list', 'confirmed']]);
    const steps = buildSetupSteps({ lcCount: 1, shipments: [c], openErrorsByShipment: new Map(), memberCount: 2 });
    expect(steps.every((s) => s.done)).toBe(true);
    expect(steps.find((s) => s.key === 'setup.step_bank_pack')!.href).toBe('/shipments/c/report');
  });

  it('tracks setup checklist dismissal per company via cookie helpers', () => {
    expect(isSetupChecklistDismissed(undefined, 'co-1')).toBe(false);
    const cookie1 = appendDismissedCompany(undefined, 'co-1');
    expect(isSetupChecklistDismissed(cookie1, 'co-1')).toBe(true);
    expect(isSetupChecklistDismissed(cookie1, 'co-2')).toBe(false);

    const cookie2 = appendDismissedCompany(cookie1, 'co-2');
    expect(isSetupChecklistDismissed(cookie2, 'co-1')).toBe(true);
    expect(isSetupChecklistDismissed(cookie2, 'co-2')).toBe(true);
    // Idempotent append
    expect(appendDismissedCompany(cookie2, 'co-1')).toBe(cookie2);
  });
});
