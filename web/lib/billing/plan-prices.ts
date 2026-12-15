/**
 * Plan prices and billing types: the single source for /pricing, the landing teaser, Settings,
 * checkout and invoices. Kept free of Node APIs so client components can import it.
 * Limits come from lib/plans.ts. Enterprise is quoted per company (null price).
 */
import { PLANS } from '@/lib/plans';

export type PaidPlan = 'starter' | 'growth' | 'enterprise';
export type BillingCurrency = 'BDT' | 'USD';
export type PaymentMethod = 'bank_transfer' | 'bkash' | 'sslcommerz';

export interface PlanPrice {
  label: string;
  /** Monthly price; null means "custom quote". */
  monthlyBdt: number | null;
  monthlyUsd: number | null;
  summary: string;
}

function limitSummary(plan: 'starter' | 'growth'): string {
  const l = PLANS[plan];
  return `${l.shipmentsPerMonth.toLocaleString('en-US')} shipments/mo · ${l.docsPerMonth.toLocaleString('en-US')} docs/mo · ${l.seats} seats`;
}

export const DEFAULT_PLAN_PRICES: Record<PaidPlan, PlanPrice> = {
  starter: { label: 'Starter Plan (Monthly)', monthlyBdt: 6000, monthlyUsd: 49, summary: limitSummary('starter') },
  growth: { label: 'Growth Plan (Monthly)', monthlyBdt: 15500, monthlyUsd: 129, summary: limitSummary('growth') },
  enterprise: {
    label: 'Enterprise Plan',
    monthlyBdt: null,
    monthlyUsd: null,
    summary: 'Unlimited shipments, documents and seats · dedicated onboarding',
  },
};

export function getPlanAmount(plan: PaidPlan, currency: BillingCurrency): number | null {
  const entry = DEFAULT_PLAN_PRICES[plan];
  return currency === 'USD' ? entry.monthlyUsd : entry.monthlyBdt;
}

/** "USD 49 / month", "BDT 6,000 / month" or "Custom". */
export function formatPlanPrice(plan: PaidPlan, currency: BillingCurrency, suffix = ' / month'): string {
  const amount = getPlanAmount(plan, currency);
  if (amount === null) return 'Custom';
  return `${currency} ${amount.toLocaleString('en-US')}${suffix}`;
}
