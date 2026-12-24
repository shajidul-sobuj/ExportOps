/**
 * Interface strings for the workspace in English and বাংলা.
 *
 * - Each area keeps its strings in `lib/i18n/messages/<area>.ts`. The `bn` object must
 *   `satisfies Record<keyof typeof en, string>`, so a missing or extra Bengali key fails the type check.
 * - Text read from customer documents is never translated (Bengali stays verbatim, numbers stay
 *   in Latin digits, as printed). Only interface chrome is translated.
 * - Placeholders use `{name}`. Count-dependent English strings use `_one` / `_other` keys via `tn()`;
 *   Bengali uses the `_other` form for every count.
 * - Terminology follows `docs/BN_GLOSSARY.md`.
 */
import { shellMessages } from './messages/shell';
import { commonMessages } from './messages/common';
import { dashboardMessages } from './messages/dashboard';
import { shipmentsMessages } from './messages/shipments';
import { shipmentDetailMessages } from './messages/shipment-detail';
import { documentsMessages } from './messages/documents';
import { reviewMessages } from './messages/review';
import { bondsMessages } from './messages/bonds';
import { notificationsMessages } from './messages/notifications';
import { settingsMessages } from './messages/settings';
import { wizardMessages } from './messages/wizard';
import { researchMessages } from './messages/research';
import { portsMessages } from './messages/ports';
import { rulesMessages } from './messages/rules';
import { tradeMessages } from './messages/trade';
import { authMessages } from './messages/auth';
import { landingMessages } from './messages/landing';
import { publicChromeMessages } from './messages/public-chrome';

export type UiLocale = 'en' | 'bn';

export const LOCALE_COOKIE = 'exportops-lang';

const en = {
  ...shellMessages.en,
  ...commonMessages.en,
  ...dashboardMessages.en,
  ...shipmentsMessages.en,
  ...shipmentDetailMessages.en,
  ...documentsMessages.en,
  ...reviewMessages.en,
  ...bondsMessages.en,
  ...notificationsMessages.en,
  ...settingsMessages.en,
  ...wizardMessages.en,
  ...researchMessages.en,
  ...portsMessages.en,
  ...rulesMessages.en,
  ...tradeMessages.en,
  ...authMessages.en,
  ...landingMessages.en,
  ...publicChromeMessages.en,
};

const bn: Record<keyof typeof en, string> = {
  ...shellMessages.bn,
  ...commonMessages.bn,
  ...dashboardMessages.bn,
  ...shipmentsMessages.bn,
  ...shipmentDetailMessages.bn,
  ...documentsMessages.bn,
  ...reviewMessages.bn,
  ...bondsMessages.bn,
  ...notificationsMessages.bn,
  ...settingsMessages.bn,
  ...wizardMessages.bn,
  ...researchMessages.bn,
  ...portsMessages.bn,
  ...rulesMessages.bn,
  ...tradeMessages.bn,
  ...authMessages.bn,
  ...landingMessages.bn,
  ...publicChromeMessages.bn,
};

export type MessageKey = keyof typeof en;
export type MessageVars = Record<string, string | number>;

export const UI_STRINGS: Record<UiLocale, Record<string, string>> = { en, bn };

export function parseLocale(value: string | undefined | null): UiLocale {
  return value === 'bn' ? 'bn' : 'en';
}

function interpolate(template: string, vars?: MessageVars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

/** Look up a string; falls back to English, then to the key itself. */
export function translate(locale: UiLocale, key: string, vars?: MessageVars): string {
  const template = UI_STRINGS[locale]?.[key] ?? UI_STRINGS.en[key] ?? key;
  return interpolate(template, vars);
}

/** Count-aware lookup: `${key}_one` for exactly 1 in English, otherwise `${key}_other`. `{count}` is filled in. */
export function translateCount(locale: UiLocale, key: string, count: number, vars?: MessageVars): string {
  const form = locale === 'en' && count === 1 ? 'one' : 'other';
  return translate(locale, `${key}_${form}`, { count, ...vars });
}

export interface Translator {
  locale: UiLocale;
  t: (key: MessageKey, vars?: MessageVars) => string;
  tn: (key: string, count: number, vars?: MessageVars) => string;
}

export function createTranslator(locale: UiLocale): Translator {
  return {
    locale,
    t: (key, vars) => translate(locale, key, vars),
    tn: (key, count, vars) => translateCount(locale, key, count, vars),
  };
}
