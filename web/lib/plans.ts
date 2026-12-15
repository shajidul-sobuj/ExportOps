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

export function isPilotExpired(
  plan: string,
  planExpiresAt: string | null | undefined,
  now: Date = new Date()
): boolean {
  if (plan !== 'pilot' || !planExpiresAt) return false;
  const expiresMs = Date.parse(planExpiresAt);
  if (Number.isNaN(expiresMs)) return false;
  return expiresMs < now.getTime();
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
  kind: 'pilot_ended' | 'limit_reached';
  message: string;
  /** Display name of the plan, for the translated banner. */
  planLabel: string;
}

const PLAN_LABELS: Record<string, string> = { pilot: 'Pilot', starter: 'Starter', growth: 'Growth', enterprise: 'Enterprise' };

/**
 * Workspace-wide plan banner (IMPLEMENTATION.md §12.12 copy): the pilot has ended, or this month's
 * shipment or document limit is reached. Returns null when neither applies.
 */
export function getPlanNotice(params: {
  plan: string;
  planExpiresAt: string | null | undefined;
  usage: { docs_processed: number; shipments_created: number } | null;
  now?: Date;
}): PlanNotice | null {
  if (isPilotExpired(params.plan, params.planExpiresAt, params.now)) {
    return {
      kind: 'pilot_ended',
      planLabel: PLAN_LABELS[params.plan] ?? params.plan,
      message:
        'Your free pilot has ended. Your data is safe and you can still view and export it. Request an upgrade to keep working.',
    };
  }
  if (params.usage) {
    const limits = getPlanLimits(params.plan);
    if (params.usage.shipments_created >= limits.shipmentsPerMonth || params.usage.docs_processed >= limits.docsPerMonth) {
      const label = PLAN_LABELS[params.plan] ?? params.plan;
      return {
        kind: 'limit_reached',
        planLabel: label,
        message: `You've reached this month's limit on your ${label} plan. Request an upgrade to continue.`,
      };
    }
  }
  return null;
}
