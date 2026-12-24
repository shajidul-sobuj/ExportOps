import { describe, expect, it } from 'vitest';
import { commonMessages } from '@/lib/i18n/messages/common';
import { shellMessages } from '@/lib/i18n/messages/shell';
import { dashboardMessages } from '@/lib/i18n/messages/dashboard';
import { shipmentsMessages } from '@/lib/i18n/messages/shipments';
import { shipmentDetailMessages } from '@/lib/i18n/messages/shipment-detail';
import { documentsMessages } from '@/lib/i18n/messages/documents';
import { reviewMessages } from '@/lib/i18n/messages/review';
import { bondsMessages } from '@/lib/i18n/messages/bonds';
import { notificationsMessages } from '@/lib/i18n/messages/notifications';
import { settingsMessages } from '@/lib/i18n/messages/settings';
import { wizardMessages } from '@/lib/i18n/messages/wizard';
import { researchMessages } from '@/lib/i18n/messages/research';
import { portsMessages } from '@/lib/i18n/messages/ports';
import { rulesMessages } from '@/lib/i18n/messages/rules';
import { tradeMessages } from '@/lib/i18n/messages/trade';
import { authMessages } from '@/lib/i18n/messages/auth';
import { landingMessages } from '@/lib/i18n/messages/landing';
import { createTranslator, parseLocale, translate, translateCount, UI_STRINGS } from '@/lib/i18n/translations';
import { docStatusLabel, docTypeLabel, DOC_TYPE_KEYS, shipmentStatusLabel } from '@/lib/i18n/labels';
import { DOC_STATUSES, SHIPMENT_STATUSES } from '@/lib/documents/constants';

const MODULES = { shell: shellMessages, common: commonMessages, dashboard: dashboardMessages, shipments: shipmentsMessages, 'shipment-detail': shipmentDetailMessages, 'documents': documentsMessages, 'review': reviewMessages, 'bonds': bondsMessages, 'notifications': notificationsMessages, 'settings': settingsMessages, 'wizard': wizardMessages, 'research': researchMessages, 'ports': portsMessages, 'rules': rulesMessages, trade: tradeMessages, auth: authMessages, landing: landingMessages };

function placeholders(s: string): string[] {
  return [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
}

const BENGALI = /[ঀ-৿]/;

describe('i18n dictionaries', () => {
  it('has no key defined in two message modules (spreads would silently overwrite)', () => {
    const seen = new Map<string, string>();
    for (const [name, mod] of Object.entries(MODULES)) {
      for (const key of Object.keys(mod.en)) {
        expect(seen.get(key), `${key} is in both ${seen.get(key)} and ${name}`).toBeUndefined();
        seen.set(key, name);
      }
    }
  });

  it('gives every English key a non-empty Bengali string with the same placeholders', () => {
    for (const key of Object.keys(UI_STRINGS.en)) {
      const bn = UI_STRINGS.bn[key];
      expect(bn, key).toBeTruthy();
      expect(placeholders(bn), key).toEqual(placeholders(UI_STRINGS.en[key]));
    }
    expect(Object.keys(UI_STRINGS.bn).sort()).toEqual(Object.keys(UI_STRINGS.en).sort());
  });

  it('writes Bengali strings in Bengali script', () => {
    // Strings that are product names, codes or symbols on purpose.
    const latinAllowed = new Set(Object.keys(UI_STRINGS.en).filter((k) => !BENGALI.test(UI_STRINGS.bn[k])));
    // Language names are shown in their own script (endonyms) in both locales.
    const endonyms = new Set(['set.english']);
    const unexpected = [...latinAllowed].filter(
      (k) => !endonyms.has(k) && UI_STRINGS.bn[k] === UI_STRINGS.en[k] && /[a-z]{4,}/.test(UI_STRINGS.en[k]),
    );
    expect(unexpected).toEqual([]);
  });

  it('keeps numbers in Latin digits (docs/BN_GLOSSARY.md rule 2)', () => {
    const withBengaliDigits = Object.entries(UI_STRINGS.bn).filter(([, v]) => /[\u09E6-\u09EF]/.test(v));
    expect(withBengaliDigits).toEqual([]);
  });

  it('keeps count forms paired', () => {
    for (const key of Object.keys(UI_STRINGS.en)) {
      if (key.endsWith('_one')) expect(UI_STRINGS.en[key.replace(/_one$/, '_other')], key).toBeTruthy();
    }
  });

  it('labels every status and document type in both languages', () => {
    for (const locale of ['en', 'bn'] as const) {
      for (const s of DOC_STATUSES) expect(docStatusLabel(locale, s)).not.toMatch(/^status\./);
      for (const s of SHIPMENT_STATUSES) expect(shipmentStatusLabel(locale, s)).not.toMatch(/^status\./);
      for (const d of DOC_TYPE_KEYS) expect(docTypeLabel(locale, d)).not.toMatch(/^doctype\./);
    }
    expect(docTypeLabel('bn', null)).toBe(translate('bn', 'doctype.other'));
  });

  it('interpolates, counts and parses locales', () => {
    expect(translateCount('en', 'count.shipments', 1)).toBe('1 shipment');
    expect(translateCount('en', 'count.shipments', 3)).toBe('3 shipments');
    expect(translateCount('bn', 'count.shipments', 3)).toBe('3টি শিপমেন্ট');
    expect(parseLocale('bn')).toBe('bn');
    expect(parseLocale('fr')).toBe('en');
    expect(parseLocale(undefined)).toBe('en');
    expect(createTranslator('bn').t('nav.dashboard')).toBe('ড্যাশবোর্ড');
  });
});

describe('Review Studio labels', () => {
  it('translates every field label and section title from review-fields.ts', async () => {
    const { FIELD_SPECS, FIELD_SECTIONS } = await import('@/lib/documents/review-fields');
    const { fieldLabel, sectionLabel } = await import('@/lib/i18n/labels');
    const untranslated: string[] = [];
    for (const specs of Object.values(FIELD_SPECS)) {
      for (const spec of specs) if (fieldLabel('bn', spec.label) === spec.label) untranslated.push(spec.label);
    }
    for (const secs of Object.values(FIELD_SECTIONS)) {
      for (const sec of secs) if (sectionLabel('bn', sec.title) === sec.title) untranslated.push(sec.title);
    }
    for (const title of ['Other', 'Fields']) if (sectionLabel('bn', title) === title) untranslated.push(title);
    expect(untranslated).toEqual([]);
    expect(fieldLabel('en', 'Tolerance + (%)')).toBe('Tolerance + (%)');
    expect(fieldLabel('bn', 'Tolerance - (%)')).toBe('টলারেন্স - (%)');
    expect(fieldLabel('bn', 'Unknown label')).toBe('Unknown label');
  });
});
