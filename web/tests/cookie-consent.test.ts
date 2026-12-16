import { describe, expect, it } from 'vitest';
import {
  COOKIE_CONSENT_VERSION,
  DEFAULT_OPTIONAL_PREFERENCES,
  buildCookieConsent,
  formatConsentAnnouncement,
  parseCookieConsent,
} from '@/lib/cookies/consent';

describe('cookie consent helpers', () => {
  it('starts every optional category off by default', () => {
    expect(DEFAULT_OPTIONAL_PREFERENCES.preferences).toBe(false);
    expect(DEFAULT_OPTIONAL_PREFERENCES.analytics).toBe(false);
  });

  it('builds accepted, rejected, and custom payloads with necessary always true', () => {
    const accepted = buildCookieConsent('accepted');
    expect(accepted).toMatchObject({
      version: COOKIE_CONSENT_VERSION,
      decision: 'accepted',
      necessary: true,
      preferences: true,
      analytics: true,
    });

    const rejected = buildCookieConsent('rejected');
    expect(rejected).toMatchObject({
      version: COOKIE_CONSENT_VERSION,
      decision: 'rejected',
      necessary: true,
      preferences: false,
      analytics: false,
    });

    const custom = buildCookieConsent('custom', { preferences: true, analytics: false });
    expect(custom).toMatchObject({
      version: COOKIE_CONSENT_VERSION,
      decision: 'custom',
      necessary: true,
      preferences: true,
      analytics: false,
    });
  });

  it('round-trips valid consent JSON and rejects malformed or outdated payloads', () => {
    const saved = buildCookieConsent('custom', { preferences: true, analytics: false });
    expect(parseCookieConsent(JSON.stringify(saved))).toEqual(saved);

    expect(parseCookieConsent(null)).toBeNull();
    expect(parseCookieConsent('')).toBeNull();
    expect(parseCookieConsent('{bad json')).toBeNull();
    expect(parseCookieConsent(JSON.stringify({ ...saved, version: 999 }))).toBeNull();
    expect(parseCookieConsent(JSON.stringify({ ...saved, decision: 'unknown' }))).toBeNull();
  });

  it('produces clear aria-live announcements for every decision state', () => {
    expect(formatConsentAnnouncement(buildCookieConsent('accepted'))).toContain('accepted');
    expect(formatConsentAnnouncement(buildCookieConsent('rejected'))).toContain('rejected');
    expect(
      formatConsentAnnouncement(buildCookieConsent('custom', { preferences: true, analytics: false })),
    ).toContain('preference cookies');
    expect(
      formatConsentAnnouncement(buildCookieConsent('custom', { preferences: false, analytics: false })),
    ).toContain('only necessary cookies');
  });
});
