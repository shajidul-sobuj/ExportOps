import type { DocStatus, DocType, ShipmentStatus } from '@/lib/documents/constants';
import { translate, type UiLocale } from './translations';

/** Locale-aware labels for enum values. Safe in server and client code. */
export function docTypeLabel(locale: UiLocale, type: string | null | undefined): string {
  return type ? translate(locale, `doctype.${type}`) : translate(locale, 'doctype.other');
}

export function docStatusLabel(locale: UiLocale, status: DocStatus): string {
  return translate(locale, `status.doc.${status}`);
}

export function shipmentStatusLabel(locale: UiLocale, status: ShipmentStatus): string {
  return translate(locale, `status.shipment.${status}`);
}

export const DOC_TYPE_KEYS: readonly DocType[] = [
  'invoice',
  'packing_list',
  'letter_of_credit',
  'bill_of_lading',
  'utilization_declaration',
  'other',
];

function labelSlug(label: string): string {
  return label
    .replace('+', ' plus ')
    .replace(/ - /g, ' minus ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

/** Review Studio field label in the interface language; falls back to the English label. */
export function fieldLabel(locale: UiLocale, englishLabel: string): string {
  const key = `field.${labelSlug(englishLabel)}`;
  const out = translate(locale, key);
  return out === key ? englishLabel : out;
}

/** Review Studio section title in the interface language; falls back to the English title. */
export function sectionLabel(locale: UiLocale, englishTitle: string): string {
  const key = `section.${labelSlug(englishTitle)}`;
  const out = translate(locale, key);
  return out === key ? englishTitle : out;
}
