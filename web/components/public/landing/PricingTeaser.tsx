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

export interface PricingComparisonFeature {
  key: string;
  label: string;
  included: boolean;
}

export interface PricingTierCard {
  id: 'pilot' | 'starter' | 'growth';
  name: string;
  description: string;
  recommended?: {
    label: string;
    reason: string;
  };
  features: readonly PricingComparisonFeature[];
  ctaLabel: string;
  ctaHref: string;
}

/**
 * Three-plan comparison data grounded in `lib/plans.ts` and `lib/billing/plan-prices.ts`.
 * Every card carries the exact same five feature slots in the same order so rows stay aligned.
 */
export const COMPARISON_TIERS: readonly PricingTierCard[] = [
  {
    id: 'pilot',
    name: 'Pilot',
    description: 'For teams evaluating ExportOps on live export documents.',
    features: [
      {
        key: 'shipments',
        label: `${PLANS.pilot.shipmentsPerMonth} shipments / month`,
        included: true,
      },
      {
        key: 'documents-seats',
        label: `${PLANS.pilot.docsPerMonth} documents / month · ${PLANS.pilot.seats} seats`,
        included: true,
      },
      {
        key: 'ocr-rules',
        label: 'EN & বাংলা OCR, 28 rules & BondIQ',
        included: true,
      },
      {
        key: 'ongoing-invoicing',
        label: 'Ongoing access & A4 Tax Invoice',
        included: false,
      },
      {
        key: 'multi-company',
        label: 'Multi-company switcher & priority onboarding',
        included: false,
      },
    ],
    ctaLabel: 'Start free 30-day pilot',
    ctaHref: '/signup',
  },
  {
    id: 'starter',
    name: 'Starter',
    description: 'For single-factory teams shipping monthly against LCs.',
    recommended: {
      label: 'Recommended',
      reason: 'For active LC teams',
    },
    features: [
      {
        key: 'shipments',
        label: `${PLANS.starter.shipmentsPerMonth} shipments / month`,
        included: true,
      },
      {
        key: 'documents-seats',
        label: `${PLANS.starter.docsPerMonth} documents / month · ${PLANS.starter.seats} seats`,
        included: true,
      },
      {
        key: 'ocr-rules',
        label: 'EN & বাংলা OCR, 28 rules & BondIQ',
        included: true,
      },
      {
        key: 'ongoing-invoicing',
        label: 'Ongoing access & A4 Tax Invoice',
        included: true,
      },
      {
        key: 'multi-company',
        label: 'Multi-company switcher & priority onboarding',
        included: false,
      },
    ],
    ctaLabel: 'Start Starter plan',
    ctaHref: '/signup',
  },
  {
    id: 'growth',
    name: 'Growth',
    description: 'For multi-factory groups and C&F documentation desks.',
    features: [
      {
        key: 'shipments',
        label: `${PLANS.growth.shipmentsPerMonth} shipments / month`,
        included: true,
      },
      {
        key: 'documents-seats',
        label: `${PLANS.growth.docsPerMonth.toLocaleString('en-US')} documents / month · ${PLANS.growth.seats} seats`,
        included: true,
      },
      {
        key: 'ocr-rules',
        label: 'EN & বাংলা OCR, 28 rules & BondIQ',
        included: true,
      },
      {
        key: 'ongoing-invoicing',
        label: 'Ongoing access & A4 Tax Invoice',
        included: true,
      },
      {
        key: 'multi-company',
        label: 'Multi-company switcher & priority onboarding',
        included: true,
      },
    ],
    ctaLabel: 'Start Growth plan',
    ctaHref: '/signup',
  },
] as const;

export default function PricingTeaser({
  initialCurrency = 'BDT',
}: {
  initialCurrency?: BillingCurrency;
}) {
  const [currency, setCurrency] = React.useState<BillingCurrency>(initialCurrency);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          label="Price currency"
          value={currency}
          onChange={setCurrency}
          options={CURRENCY_OPTIONS}
        />
        <p className="max-w-xl text-xs/[1.6] text-ink-3">
          Paid prices exclude tax. Every plan runs the same 28 rules, with a 09:00 Dhaka email
          digest and in-app alerts (WhatsApp Cloud API ready).
        </p>
      </div>

      {/*
        Equal-width 3-column comparison grid using CSS subgrid on desktop so plan name, monthly
        price, one-line description, five-item feature list, and CTA align at the exact same
        vertical position across all three cards.
      */}
      <div
        data-testid="pricing-comparison-grid"
        className="grid grid-cols-1 md:grid-cols-3 md:grid-rows-[auto_auto_auto_1fr_auto] gap-x-6 gap-y-8 md:gap-y-0 pt-4"
      >
        {COMPARISON_TIERS.map((tier) => {
          const isRecommended = Boolean(tier.recommended);
          const priceLabel =
            tier.id === 'pilot'
              ? currency === 'USD'
                ? 'USD 0 / month'
                : 'BDT 0 / month'
              : formatPlanPrice(tier.id, currency);
          const taxSuffix = tier.id === 'pilot' ? '30-day pilot' : 'excl. tax';
          const [priceAmount, pricePeriod] = priceLabel.split(' / ');

          return (
            <article
              key={tier.id}
              data-plan-card={tier.id}
              className={`relative md:row-span-5 md:grid md:grid-rows-subgrid rounded-2xl bg-surface-1 transition-colors ${
                isRecommended
                  ? 'border-2 border-[#165144] dark:border-[#41B784] p-[23px]'
                  : 'border border-line hover:border-line-strong p-6'
              }`}
            >
              {/* Overlapping top-center Recommended badge with explicit suitability reason */}
              {tier.recommended && (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 z-10 whitespace-nowrap rounded-full bg-[#165144] dark:bg-[#41B784] px-3 py-1 text-[11px] font-semibold text-white dark:text-[#0B1612] shadow-sm">
                  {tier.recommended.label} · {tier.recommended.reason}
                </div>
              )}

              {/* Slot 1: Plan name (identical typography across all 3 cards) */}
              <div className="pt-1 pb-3">
                <h3
                  data-slot="plan-name"
                  className="text-lg/[1.3] font-bold font-display tracking-[-0.015em] text-ink-1"
                >
                  {tier.name}
                </h3>
              </div>

              {/* Slot 2: Monthly price + B2B excl. tax / trial label */}
              <div
                data-slot="plan-price"
                className="pb-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5"
              >
                <span className="whitespace-nowrap text-ink-1">
                  <span className="text-2xl/[1.15] lg:text-[1.75rem]/[1.15] font-bold font-display tracking-[-0.02em] tabular-nums">
                    {priceAmount}
                  </span>
                  {pricePeriod && <span className="text-sm font-medium text-ink-2"> / {pricePeriod}</span>}
                </span>
                <span className="text-xs font-sans font-medium text-ink-3 whitespace-nowrap">
                  {taxSuffix}
                </span>
              </div>

              {/* Slot 3: One-line description */}
              <p
                data-slot="plan-description"
                className="pb-5 text-sm text-ink-2 leading-relaxed"
              >
                {tier.description}
              </p>

              {/* Slot 4: Five-item feature list (exact same 5 rows on every card; "—" when not included) */}
              <ul
                data-slot="plan-features"
                className="border-t border-line divide-y divide-line/60 mb-6"
              >
                {tier.features.map((feat) => (
                  <li
                    key={feat.key}
                    className="min-h-[44px] py-2.5 flex items-center gap-2.5 text-[13px] leading-snug tabular-nums"
                  >
                    {feat.included ? (
                      <>
                        <Check
                          className="w-4 h-4 text-[#165144] dark:text-[#41B784] shrink-0"
                          aria-hidden="true"
                        />
                        <span className="text-ink-2">
                          {feat.label.includes('বাংলা') ? (
                            <>
                              {feat.label.split('বাংলা')[0]}
                              <span lang="bn" className="font-bengali">বাংলা</span>
                              {feat.label.split('বাংলা').slice(1).join('বাংলা')}
                            </>
                          ) : (
                            feat.label
                          )}
                        </span>
                      </>
                    ) : (
                      <>
                        <span
                          aria-hidden="true"
                          className="w-4 text-center font-mono font-semibold text-ink-3 shrink-0"
                        >
                          —
                        </span>
                        <span className="text-ink-3">
                          {feat.label}
                          <span className="sr-only"> (not included)</span>
                        </span>
                      </>
                    )}
                  </li>
                ))}
              </ul>

              {/* Slot 5: CTA button inside each card (filled only on Recommended) */}
              <div data-slot="plan-cta" className="self-end">
                <Link
                  href={tier.ctaHref}
                  className={`w-full inline-flex items-center justify-center gap-1.5 rounded-xl text-xs sm:text-sm font-semibold h-11 px-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165144]/40 dark:focus-visible:ring-[#41B784]/45 ${
                    isRecommended
                      ? 'bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0B1612]'
                      : 'border border-line-strong bg-surface-2 hover:bg-surface-1 text-ink-1'
                  }`}
                >
                  <span>{tier.ctaLabel}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </Link>
              </div>
            </article>
          );
        })}
      </div>

      {/* Centered text link below the three cards */}
      <div className="pt-2 text-center">
        <Link
          href="/pricing#compare"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#165144] dark:text-[#41B784] hover:underline underline-offset-4"
        >
          <span>Compare all features</span>
          <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
