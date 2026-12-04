export type UiLocale = 'en' | 'bn';

export const UI_STRINGS: Record<UiLocale, Record<string, string>> = {
  en: {
    'nav.dashboard': 'Control Tower',
    'nav.shipments': 'Shipments',
    'nav.documents': 'Documents',
    'nav.bonds': 'LCs & Bonds',
    'nav.notifications': 'Notifications',
    'nav.settings': 'Settings',
    'nav.admin': 'Admin Console',
    'nav.new_shipment': 'New shipment',
    'nav.sign_out': 'Sign out',
    'group.operations': 'Operations',
    'group.monitoring': 'Alerts',
    'group.workspace': 'Workspace',
    'header.new_shipment': 'New Shipment',
    'header.document_hub': 'Document Hub',
    'header.review_studio': 'Review Studio',
    'header.bondiq': 'BondIQ — LCs & Bonds',
    'header.admin': 'Platform Admin',
    'header.search_placeholder': 'Search shipments, LCs...',
    'settings.language_label': 'Interface language:',
  },
  bn: {
    'nav.dashboard': 'কন্ট্রোল টাওয়ার',
    'nav.shipments': 'শিপমেন্ট',
    'nav.documents': 'ডকুমেন্ট হাব',
    'nav.bonds': 'এলসি ও বন্ড',
    'nav.notifications': 'বিজ্ঞপ্তি',
    'nav.settings': 'সেটিংস',
    'nav.admin': 'অ্যাডমিন কনসোল',
    'nav.new_shipment': 'নতুন শিপমেন্ট',
    'nav.sign_out': 'সাইন আউট',
    'group.operations': 'অপারেশনস',
    'group.monitoring': 'সতর্কতা',
    'group.workspace': 'ওয়ার্কস্পেস',
    'header.new_shipment': 'নতুন শিপমেন্ট',
    'header.document_hub': 'ডকুমেন্ট হাব',
    'header.review_studio': 'রিভিউ স্টুডিও',
    'header.bondiq': 'বন্ডআইকিউ — এলসি ও বন্ড',
    'header.admin': 'প্ল্যাটফর্ম অ্যাডমিন',
    'header.search_placeholder': 'শিপমেন্ট বা এলসি খুঁজুন...',
    'settings.language_label': 'ইন্টারফেস ভাষা:',
  },
};

export function translate(locale: UiLocale, key: string): string {
  return UI_STRINGS[locale]?.[key] ?? UI_STRINGS.en[key] ?? key;
}
