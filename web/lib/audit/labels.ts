import { UI_STRINGS, type UiLocale } from '@/lib/i18n/translations';

/** Plain-language labels for audit_log actions shown in activity lists and the tenant audit log. */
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
  'discrepancy.open': 'Finding reopened',
  'discrepancy.acknowledged': 'Finding acknowledged',
  'discrepancy.resolved': 'Finding resolved',
  'lc.updated': 'LC terms updated',
  'lc.closed': 'LC closed',
  'bond.create': 'Bond entry added',
  'bond.update': 'Bond entry updated',
  'bond.close': 'Bond entry closed',
  'bond.utilization_create': 'Use recorded',
  'bond.utilization_override': 'Use recorded above the remaining balance',
  'bond.utilization_delete': 'Recorded use deleted',
  'bond.utilization_auto': 'UD utilization auto-posted from shipment',
  'bond.utilization_auto_exceeded': 'UD utilization auto-posted above remaining balance',
  'bond.utilization_auto_reversed': 'Auto-posted UD utilization reversed',
  'member.invite': 'Teammate invited',
  'member.invite_accepted': 'Invitation accepted',
  'member.invite_revoke': 'Invitation revoked',
  'member.role_update': 'Member role changed',
  'member.remove': 'Member removed',
  'company.create': 'Company created',
  'company.update': 'Company settings updated',
  'company.export': 'Company data exported',
  'billing.invoice_created': 'Billing invoice created',
  'billing.invoice_paid': 'Billing invoice paid',
  'billing.invoice_failed': 'Billing payment failed',
  'plan.request': 'Plan upgrade requested',
  'alerts.whatsapp_test': 'Test WhatsApp alert sent',
  'sample_data.remove': 'Sample data removed',
};

const ENTITY_LABELS: Record<string, string> = {
  document: 'Document',
  shipment: 'Shipment',
  lc: 'Letter of Credit',
  bond_entry: 'Bond entry',
  bond_utilization: 'Bond utilization',
  discrepancy: 'Discrepancy',
  membership: 'Team member',
  invite: 'Invitation',
  company: 'Company',
  billing_invoice: 'Billing invoice',
  plan_request: 'Plan request',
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

export function humanizeEntity(entity: string, locale: UiLocale = 'en'): string {
  return (
    UI_STRINGS[locale][`audit.entity.${entity}`] ??
    ENTITY_LABELS[entity] ??
    entity.replaceAll('_', ' ').replace(/^\w/, (c) => c.toUpperCase())
  );
}
