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
