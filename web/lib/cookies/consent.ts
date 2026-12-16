export const COOKIE_CONSENT_STORAGE_KEY = 'exportops-cookie-consent';
export const COOKIE_CONSENT_VERSION = 1;
export const COOKIE_CONSENT_OPEN_EVENT = 'exportops:open-cookie-settings';

export type CookieConsentDecision = 'accepted' | 'rejected' | 'custom';

export interface CookieConsentPreferences {
  version: number;
  decision: CookieConsentDecision;
  /** Strictly necessary cookies (Supabase auth session, active workspace, consent record). Always true. */
  necessary: true;
  /** Optional preference cookies/storage (interface language, theme, sidebar/alert settings). Starts off. */
  preferences: boolean;
  /** Optional diagnostics & analytics (sample category — error telemetry excluding document content). Starts off. */
  analytics: boolean;
  updatedAt: string;
}

export const DEFAULT_OPTIONAL_PREFERENCES = {
  preferences: false,
  analytics: false,
} as const;

export function parseCookieConsent(raw: string | null | undefined): CookieConsentPreferences | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<CookieConsentPreferences>;
    if (
      parsed &&
      parsed.version === COOKIE_CONSENT_VERSION &&
      (parsed.decision === 'accepted' ||
        parsed.decision === 'rejected' ||
        parsed.decision === 'custom') &&
      typeof parsed.preferences === 'boolean' &&
      typeof parsed.analytics === 'boolean'
    ) {
      return {
        version: COOKIE_CONSENT_VERSION,
        decision: parsed.decision,
        necessary: true,
        preferences: parsed.preferences,
        analytics: parsed.analytics,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      };
    }
  } catch {
    // Ignore malformed values and re-prompt
  }
  return null;
}

export function buildCookieConsent(
  decision: CookieConsentDecision,
  optional?: { preferences: boolean; analytics: boolean },
): CookieConsentPreferences {
  if (decision === 'accepted') {
    return {
      version: COOKIE_CONSENT_VERSION,
      decision: 'accepted',
      necessary: true,
      preferences: true,
      analytics: true,
      updatedAt: new Date().toISOString(),
    };
  }
  if (decision === 'rejected') {
    return {
      version: COOKIE_CONSENT_VERSION,
      decision: 'rejected',
      necessary: true,
      preferences: false,
      analytics: false,
      updatedAt: new Date().toISOString(),
    };
  }
  return {
    version: COOKIE_CONSENT_VERSION,
    decision: 'custom',
    necessary: true,
    preferences: Boolean(optional?.preferences),
    analytics: Boolean(optional?.analytics),
    updatedAt: new Date().toISOString(),
  };
}

function readCookieValue(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const parts = document.cookie ? document.cookie.split('; ') : [];
  for (const part of parts) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const key = part.slice(0, eq);
    if (key === name) {
      try {
        return decodeURIComponent(part.slice(eq + 1));
      } catch {
        return null;
      }
    }
  }
  return null;
}

export function readStoredCookieConsent(): CookieConsentPreferences | null {
  if (typeof window === 'undefined') return null;
  try {
    const fromStorage = parseCookieConsent(window.localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY));
    if (fromStorage) return fromStorage;
  } catch {
    // Fall back to cookie
  }
  return parseCookieConsent(readCookieValue(COOKIE_CONSENT_STORAGE_KEY));
}

export function persistCookieConsent(consent: CookieConsentPreferences): void {
  if (typeof window === 'undefined') return;
  const serialized = JSON.stringify(consent);
  try {
    window.localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, serialized);
  } catch {
    // Non-fatal if storage is blocked
  }
  try {
    const maxAge = 60 * 60 * 24 * 365;
    document.cookie = `${COOKIE_CONSENT_STORAGE_KEY}=${encodeURIComponent(serialized)}; path=/; max-age=${maxAge}; samesite=lax`;
  } catch {
    // Non-fatal
  }
}

export function formatConsentAnnouncement(consent: CookieConsentPreferences): string {
  if (consent.decision === 'accepted') {
    return 'Cookie preferences saved: all optional cookies accepted.';
  }
  if (consent.decision === 'rejected') {
    return 'Cookie preferences saved: optional cookies rejected. Only necessary cookies are active.';
  }
  const enabled: string[] = [];
  if (consent.preferences) enabled.push('preference cookies');
  if (consent.analytics) enabled.push('analytics and diagnostics');
  if (enabled.length === 0) {
    return 'Cookie preferences saved: only necessary cookies are active.';
  }
  return `Cookie preferences saved: necessary cookies and ${enabled.join(' and ')} enabled.`;
}
