export const PLANS = {
  pilot: { shipmentsPerMonth: 20, docsPerMonth: 100, seats: 3, days: 30 },
  starter: { shipmentsPerMonth: 100, docsPerMonth: 500, seats: 5 },
  growth: { shipmentsPerMonth: 500, docsPerMonth: 2500, seats: 15 },
  enterprise: { shipmentsPerMonth: Infinity, docsPerMonth: Infinity, seats: Infinity },
} as const;

export type PlanId = keyof typeof PLANS;

export function getPlanLimits(plan: string) {
  if (plan in PLANS) {
    return PLANS[plan as PlanId];
  }
  return PLANS.pilot;
}

export const PAID_GRACE_PERIOD_DAYS = 7;
const MS_PER_DAY = 86_400_000;
const GRACE_PLANS = new Set<string>(['starter', 'growth']);

export interface PlanExpiryCompany {
  plan: string;
  plan_expires_at?: string | null;
}

export type PlanExpiryState = 'active' | 'grace' | 'expired';

export interface PlanExpiryStatus {
  state: PlanExpiryState;
  expired: boolean;
  inGrace: boolean;
  graceEndsAt: Date | null;
  graceDaysRemaining: number;
}

export function getPlanExpiryStatus(
  company: PlanExpiryCompany,
  now: Date = new Date()
): PlanExpiryStatus {
  if (!company.plan_expires_at) {
    return { state: 'active', expired: false, inGrace: false, graceEndsAt: null, graceDaysRemaining: 0 };
  }
  const expiresMs = Date.parse(company.plan_expires_at);
  if (Number.isNaN(expiresMs)) {
    return { state: 'active', expired: false, inGrace: false, graceEndsAt: null, graceDaysRemaining: 0 };
  }
  const nowMs = now.getTime();
  if (expiresMs >= nowMs) {
    return { state: 'active', expired: false, inGrace: false, graceEndsAt: null, graceDaysRemaining: 0 };
  }

  if (GRACE_PLANS.has(company.plan)) {
    const graceEndsMs = expiresMs + PAID_GRACE_PERIOD_DAYS * MS_PER_DAY;
    if (nowMs <= graceEndsMs) {
      const graceDaysRemaining = Math.max(1, Math.ceil((graceEndsMs - nowMs) / MS_PER_DAY));
      return {
        state: 'grace',
        expired: false,
        inGrace: true,
        graceEndsAt: new Date(graceEndsMs),
        graceDaysRemaining,
      };
    }
    return {
      state: 'expired',
      expired: true,
      inGrace: false,
      graceEndsAt: new Date(graceEndsMs),
      graceDaysRemaining: 0,
    };
  }

  return { state: 'expired', expired: true, inGrace: false, graceEndsAt: null, graceDaysRemaining: 0 };
}

/**
 * Returns true when a company's plan is past expiry (including the 7-day grace period
 * for paid tiers starter/growth; enterprise with null expiry never expires).
 */
export function isPlanExpired(
  company: PlanExpiryCompany,
  now: Date = new Date()
): boolean {
  return getPlanExpiryStatus(company, now).expired;
}

export function isPlanInGracePeriod(
  company: PlanExpiryCompany,
  now: Date = new Date()
): boolean {
  return getPlanExpiryStatus(company, now).inGrace;
}

/** Thin wrapper kept for callers/tests specifically checking pilot expiry. */
export function isPilotExpired(
  plan: string,
  planExpiresAt: string | null | undefined,
  now: Date = new Date()
): boolean {
  return plan === 'pilot' && isPlanExpired({ plan, plan_expires_at: planExpiresAt }, now);
}

export function getPlanExpiredError(plan: string): {
  code: 'pilot_expired' | 'plan_expired';
  message: string;
} {
  if (plan === 'pilot') {
    return {
      code: 'pilot_expired',
      message:
        'Your free pilot has ended. Your data is safe and you can still view and export it. Request an upgrade to keep working.',
    };
  }
  const label = PLAN_LABELS[plan] ?? plan;
  return {
    code: 'plan_expired',
    message: `Your ${label} plan has expired. Your data is safe and you can still view and export it. Renew or upgrade your plan to keep working.`,
  };
}

export function canAddSeat(
  plan: string,
  activeMemberCount: number,
  pendingInviteCount: number
): { allowed: boolean; used: number; limit: number } {
  const limit = getPlanLimits(plan).seats;
  const used = activeMemberCount + pendingInviteCount;
  return {
    allowed: used < limit,
    used,
    limit,
  };
}

export interface PlanNotice {
  kind: 'pilot_ended' | 'plan_expired' | 'plan_grace' | 'limit_reached';
  message: string;
  /** Display name of the plan, for the translated banner. */
  planLabel: string;
  /** Days remaining in the 7-day grace period (set only for `plan_grace`). */
  graceDaysRemaining?: number;
}

const PLAN_LABELS: Record<string, string> = { pilot: 'Pilot', starter: 'Starter', growth: 'Growth', enterprise: 'Enterprise' };

/**
 * Workspace-wide plan banner (IMPLEMENTATION.md §12.12 copy): the pilot or paid plan has ended,
 * a paid plan is in its 7-day grace period, or this month's shipment/document limit is reached.
 */
export function getPlanNotice(params: {
  plan: string;
  planExpiresAt: string | null | undefined;
  usage: { docs_processed: number; shipments_created: number } | null;
  now?: Date;
}): PlanNotice | null {
  const label = PLAN_LABELS[params.plan] ?? params.plan;
  const expiry = getPlanExpiryStatus(
    { plan: params.plan, plan_expires_at: params.planExpiresAt },
    params.now
  );

  if (expiry.expired) {
    if (params.plan === 'pilot') {
      return {
        kind: 'pilot_ended',
        planLabel: label,
        message:
          'Your free pilot has ended. Your data is safe and you can still view and export it. Request an upgrade to keep working.',
      };
    }
    return {
      kind: 'plan_expired',
      planLabel: label,
      message: `Your ${label} plan has expired. Your data is safe and you can still view and export it. Renew or upgrade your plan to keep working.`,
    };
  }

  if (expiry.inGrace) {
    return {
      kind: 'plan_grace',
      planLabel: label,
      graceDaysRemaining: expiry.graceDaysRemaining,
      message: `Your ${label} plan has expired (grace period: ${expiry.graceDaysRemaining}d left). Renew soon to avoid read-only mode.`,
    };
  }

  if (params.usage) {
    const limits = getPlanLimits(params.plan);
    if (params.usage.shipments_created >= limits.shipmentsPerMonth || params.usage.docs_processed >= limits.docsPerMonth) {
      return {
        kind: 'limit_reached',
        planLabel: label,
        message: `You've reached this month's limit on your ${label} plan. Request an upgrade to continue.`,
      };
    }
  }
  return null;
}
