import { describe, expect, it } from 'vitest';
import {
  getPlanExpiryStatus,
  getPlanNotice,
  isPilotExpired,
  isPlanExpired,
  isPlanInGracePeriod,
} from '@/lib/plans';

const now = new Date('2026-12-15T06:00:00Z');

describe('isPlanExpired and paid-tier grace period', () => {
  it('expires pilot immediately once plan_expires_at < now', () => {
    expect(isPlanExpired({ plan: 'pilot', plan_expires_at: '2026-12-15T05:59:59Z' }, now)).toBe(true);
    expect(isPlanInGracePeriod({ plan: 'pilot', plan_expires_at: '2026-12-15T05:59:59Z' }, now)).toBe(false);
    expect(isPlanExpired({ plan: 'pilot', plan_expires_at: '2026-12-15T06:00:00Z' }, now)).toBe(false);
    expect(isPilotExpired('pilot', '2026-12-01T00:00:00Z', now)).toBe(true);
  });

  it('grants a 7-day grace period for starter and growth before marking expired', () => {
    // 3 days past expiry -> in grace, NOT hard-expired
    const threeDaysAgo = '2026-12-12T06:00:00Z';
    for (const plan of ['starter', 'growth'] as const) {
      const status = getPlanExpiryStatus({ plan, plan_expires_at: threeDaysAgo }, now);
      expect(status.state).toBe('grace');
      expect(status.expired).toBe(false);
      expect(status.inGrace).toBe(true);
      expect(status.graceDaysRemaining).toBe(4);
      expect(isPlanExpired({ plan, plan_expires_at: threeDaysAgo }, now)).toBe(false);
      expect(isPlanInGracePeriod({ plan, plan_expires_at: threeDaysAgo }, now)).toBe(true);
    }

    // Exactly 7 days past expiry -> still at end of grace
    expect(isPlanExpired({ plan: 'starter', plan_expires_at: '2026-12-08T06:00:00Z' }, now)).toBe(false);

    // 7 days + 1 second past expiry -> expired
    for (const plan of ['starter', 'growth'] as const) {
      expect(isPlanExpired({ plan, plan_expires_at: '2026-12-08T05:59:59Z' }, now)).toBe(true);
      expect(isPlanInGracePeriod({ plan, plan_expires_at: '2026-12-08T05:59:59Z' }, now)).toBe(false);
    }
  });

  it('never expires enterprise with null expiry, but expires enterprise with explicit past expiry', () => {
    expect(isPlanExpired({ plan: 'enterprise', plan_expires_at: null }, now)).toBe(false);
    expect(isPlanExpired({ plan: 'enterprise', plan_expires_at: undefined }, now)).toBe(false);
    expect(isPlanExpired({ plan: 'enterprise', plan_expires_at: '2026-12-14T00:00:00Z' }, now)).toBe(true);
    expect(isPlanInGracePeriod({ plan: 'enterprise', plan_expires_at: '2026-12-14T00:00:00Z' }, now)).toBe(false);
  });
});

describe('getPlanNotice', () => {
  it('returns the pilot-ended copy once the pilot expiry has passed', () => {
    const notice = getPlanNotice({ plan: 'pilot', planExpiresAt: '2026-12-01T00:00:00Z', usage: null, now });
    expect(notice?.kind).toBe('pilot_ended');
    expect(notice?.message).toMatch(/^Your free pilot has ended\./);
  });

  it('returns plan_grace during the 7-day grace period for paid plans', () => {
    const notice = getPlanNotice({ plan: 'growth', planExpiresAt: '2026-12-12T06:00:00Z', usage: null, now });
    expect(notice?.kind).toBe('plan_grace');
    expect(notice?.planLabel).toBe('Growth');
    expect(notice?.graceDaysRemaining).toBe(4);
  });

  it('returns plan_expired once a paid plan passes its 7-day grace period', () => {
    const notice = getPlanNotice({ plan: 'starter', planExpiresAt: '2026-12-01T00:00:00Z', usage: null, now });
    expect(notice?.kind).toBe('plan_expired');
    expect(notice?.planLabel).toBe('Starter');
    expect(notice?.message).toMatch(/^Your Starter plan has expired\./);
  });

  it('returns the limit copy with the plan name when a monthly limit is reached', () => {
    const notice = getPlanNotice({
      plan: 'starter',
      planExpiresAt: null,
      usage: { shipments_created: 100, docs_processed: 3 },
      now,
    });
    expect(notice).toEqual({
      kind: 'limit_reached',
      planLabel: 'Starter',
      message: "You've reached this month's limit on your Starter plan. Request an upgrade to continue.",
    });
  });

  it('returns null under the limits and for unlimited plans', () => {
    expect(getPlanNotice({ plan: 'pilot', planExpiresAt: '2027-01-10T00:00:00Z', usage: { shipments_created: 2, docs_processed: 5 }, now })).toBeNull();
    expect(getPlanNotice({ plan: 'enterprise', planExpiresAt: null, usage: { shipments_created: 9999, docs_processed: 9999 }, now })).toBeNull();
  });
});
