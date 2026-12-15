import { describe, expect, it } from 'vitest';
import { getPlanNotice } from '@/lib/plans';

const now = new Date('2026-12-15T06:00:00Z');

describe('getPlanNotice', () => {
  it('returns the pilot-ended copy once the pilot expiry has passed', () => {
    const notice = getPlanNotice({ plan: 'pilot', planExpiresAt: '2026-12-01T00:00:00Z', usage: null, now });
    expect(notice?.kind).toBe('pilot_ended');
    expect(notice?.message).toMatch(/^Your free pilot has ended\./);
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
