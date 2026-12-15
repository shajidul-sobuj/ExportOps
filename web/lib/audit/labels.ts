import { UI_STRINGS, type UiLocale } from '@/lib/i18n/translations';

/** Plain-language labels for audit_log actions shown in activity lists (English source; see messages/shipment-detail.ts). */
const ACTION_LABELS: Record<string, string> = {
  'document.upload_init': 'Document uploaded',
  'document.queued': 'Document queued for reading',
  'document.processed': 'Document read and ready for review',
  'document.draft_saved': 'Review draft saved',
  'document.confirm': 'Document confirmed',
  'document.reopen': 'Document reopened for review',
  'document.delete': 'Document deleted',
  'shipment.create': 'Shipment created',
  'shipment.update': 'Shipment details updated',
  'discrepancy.status': 'Finding status changed',
  'lc.updated': 'LC terms updated',
  'lc.closed': 'LC closed',
  'bond.create': 'Bond entry added',
  'bond.update': 'Bond entry updated',
  'bond.utilization_create': 'Use recorded',
  'bond.utilization_override': 'Use recorded above the remaining balance',
  'bond.utilization_delete': 'Recorded use deleted',
  'member.invite': 'Teammate invited',
  'member.role_update': 'Member role changed',
  'member.remove': 'Member removed',
};

export function humanizeAction(action: string, locale: UiLocale = 'en'): string {
  return (
    UI_STRINGS[locale][`activity.${action}`] ??
    ACTION_LABELS[action] ??
    action
      .replaceAll('.', ' ')
      .replaceAll('_', ' ')
      .replace(/^\w/, (c) => c.toUpperCase())
  );
}
