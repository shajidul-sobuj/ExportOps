'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import { SegmentedControl } from '@/components/ui/segmented';
import { PLANS } from '@/lib/plans';
import { formatPlanPrice, type BillingCurrency } from '@/lib/billing/plan-prices';

const CURRENCY_OPTIONS: { value: BillingCurrency; label: string }[] = [
  { value: 'BDT', label: 'BDT' },
  { value: 'USD', label: 'USD' },
];

// Limits come from lib/plans.ts; prices from lib/billing/plan-prices.ts (same source as /pricing).
const TIERS = [
  {
    name: 'Pilot',
    plan: 'pilot' as const,
    subtitle: 'Try it with your real shipments',
    limits: [
      `${PLANS.pilot.shipmentsPerMonth} shipments / month`,
      `${PLANS.pilot.docsPerMonth} documents / month`,
      `${PLANS.pilot.seats} team seats · all 28 rules`,
    ],
    highlight: false,
  },
  {
    name: 'Starter',
    plan: 'starter' as const,
    subtitle: 'For exporters shipping regularly against LCs',
    limits: [
      `${PLANS.starter.shipmentsPerMonth} shipments / month`,
      `${PLANS.starter.docsPerMonth} documents / month`,
      `${PLANS.starter.seats} team seats · email digest & in-app alerts`,
    ],
    highlight: true,
  },
  {
    name: 'Growth',
    plan: 'growth' as const,
    subtitle: 'For factory groups and C&F agents',
    limits: [
      `${PLANS.growth.shipmentsPerMonth} shipments / month`,
      `${PLANS.growth.docsPerMonth.toLocaleString('en-US')} documents / month`,
      `${PLANS.growth.seats} team seats · multi-company switcher`,
    ],
    highlight: false,
  },
];

export default function PricingTeaser({ initialCurrency = 'BDT' }: { initialCurrency?: BillingCurrency }) {
  const [currency, setCurrency] = React.useState<BillingCurrency>(initialCurrency);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <SegmentedControl
          label="Price currency"
          value={currency}
          onChange={setCurrency}
          options={CURRENCY_OPTIONS}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {TIERS.map((tier) => (
          <div
            key={tier.name}
            className={`reveal-on-scroll h-full rounded-2xl border p-6 flex flex-col justify-between gap-6 bg-canvas transition-colors ${
              tier.highlight
                ? 'border-[#165144] dark:border-[#41B784] shadow-md'
                : 'border-line hover:border-line-strong'
            }`}
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-base font-bold text-ink-1">{tier.name}</span>
                {tier.highlight && (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#D2E3AA]/70 dark:bg-[#41B784]/15 text-[#165144] dark:text-[#41B784]">
                    Popular
                  </span>
                )}
              </div>
              <div>
                <div className="text-2xl font-bold font-mono tabular-nums text-ink-1 min-h-8 whitespace-nowrap">
                  {tier.plan === 'pilot' ? 'Free · 30 days' : formatPlanPrice(tier.plan, currency)}
                </div>
                <div className="text-xs text-ink-3 mt-1">{tier.subtitle}</div>
              </div>
              <ul className="space-y-2 text-xs text-ink-2 pt-2">
                {tier.limits.map((lim) => (
                  <li key={lim} className="flex items-center gap-2 tabular-nums">
                    <Check className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784] shrink-0" aria-hidden="true" />
                    <span>{lim}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              href={tier.plan === 'pilot' ? '/signup' : '/pricing'}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl text-xs font-semibold h-9 px-3.5 transition-colors ${
                tier.highlight
                  ? 'bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612]'
                  : 'border border-line-strong bg-surface-2 hover:bg-surface-1 text-ink-1'
              }`}
            >
              <span>{tier.plan === 'pilot' ? 'Start free pilot' : 'View details'}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        ))}
      </div>

      <p className="text-xs text-ink-3 leading-relaxed">
        09:00 Dhaka email digest &amp; live in-app alerts (WhatsApp Cloud API ready).
      </p>
    </div>
  );
}
