/** Plan price table and billing types. Kept free of Node APIs so client components can import it. */

export type PaidPlan = 'starter' | 'growth' | 'enterprise';
export type BillingCurrency = 'BDT' | 'USD';
export type PaymentMethod = 'bank_transfer' | 'bkash' | 'sslcommerz';

export const DEFAULT_PLAN_PRICES: Record<
  PaidPlan,
  { label: string; monthlyBdt: number; monthlyUsd: number; summary: string }
> = {
  starter: {
    label: 'Starter Plan (Monthly)',
    monthlyBdt: 15000,
    monthlyUsd: 129,
    summary: '100 shipments/mo · 500 AI docs/mo · 5 seats',
  },
  growth: {
    label: 'Growth Plan (Monthly)',
    monthlyBdt: 45000,
    monthlyUsd: 379,
    summary: '500 shipments/mo · 2,500 AI docs/mo · 15 seats',
  },
  enterprise: {
    label: 'Enterprise Plan (Monthly)',
    monthlyBdt: 120000,
    monthlyUsd: 999,
    summary: 'Unlimited shipments, docs & seats · Dedicated onboarding',
  },
};
