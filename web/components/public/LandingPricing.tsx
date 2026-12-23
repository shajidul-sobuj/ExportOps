'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { getPlanAmount, type BillingCurrency } from '@/lib/billing/plan-prices';
import { PLANS } from '@/lib/plans';
import { siteValue } from '@/lib/site-config';
import { GRID_STAGGER_SEC, RevealItem, RevealSection } from '@/components/public/LandingMotion';
import { useLanguage } from '@/components/domain/LanguageContext';

const formatInt = (n: number) => n.toLocaleString('en-US');

export default function LandingPricing() {
  const { t, locale } = useLanguage();
  const bn = locale === 'bn' ? 'font-bengali leading-relaxed' : '';
  const [currency, setCurrency] = useState<BillingCurrency>('USD');

  const isBdt = currency === 'BDT';
  const starterAmount = getPlanAmount('starter', currency);
  const growthAmount = getPlanAmount('growth', currency);
  const supportEmail = siteValue('supportEmail');

  const formatPrice = (amount: number | null): string => {
    if (amount === null) return t('landing.pricing_custom');
    return isBdt ? `৳${formatInt(amount)}` : `$${formatInt(amount)}`;
  };

  const plans = [
    {
      id: 'pilot',
      name: 'Pilot',
      price: t('landing.pricing_free'),
      per: t('landing.pricing_days', { days: PLANS.pilot.days }),
      limits: [
        t('landing.pricing_limit_shipments', { count: formatInt(PLANS.pilot.shipmentsPerMonth) }),
        t('landing.pricing_limit_docs', { count: formatInt(PLANS.pilot.docsPerMonth) }),
        t('landing.pricing_limit_seats', { count: formatInt(PLANS.pilot.seats) }),
      ],
      cta: t('landing.pricing_cta_pilot'),
      href: '/signup',
      external: false,
      highlighted: true,
    },
    {
      id: 'starter',
      name: 'Starter',
      price: formatPrice(starterAmount),
      per: t('landing.pricing_per_month'),
      limits: [
        t('landing.pricing_limit_shipments', { count: formatInt(PLANS.starter.shipmentsPerMonth) }),
        t('landing.pricing_limit_docs', { count: formatInt(PLANS.starter.docsPerMonth) }),
        t('landing.pricing_limit_seats', { count: formatInt(PLANS.starter.seats) }),
      ],
      cta: t('landing.pricing_cta_starter'),
      href: '/signup?plan=starter',
      external: false,
      highlighted: false,
    },
    {
      id: 'growth',
      name: 'Growth',
      price: formatPrice(growthAmount),
      per: t('landing.pricing_per_month'),
      limits: [
        t('landing.pricing_limit_shipments', { count: formatInt(PLANS.growth.shipmentsPerMonth) }),
        t('landing.pricing_limit_docs', { count: formatInt(PLANS.growth.docsPerMonth) }),
        t('landing.pricing_limit_seats', { count: formatInt(PLANS.growth.seats) }),
      ],
      cta: t('landing.pricing_cta_growth'),
      href: '/signup?plan=growth',
      external: false,
      highlighted: false,
    },
    {
      id: 'enterprise',
      name: 'Enterprise',
      price: formatPrice(getPlanAmount('enterprise', currency)),
      per: '',
      limits: [
        t('landing.pricing_unlimited_shipments'),
        t('landing.pricing_unlimited_docs'),
        t('landing.pricing_unlimited_seats'),
      ],
      cta: t('landing.pricing_cta_enterprise'),
      href: `mailto:${supportEmail}?subject=ExportOps%20Enterprise%20Plan`,
      external: true,
      highlighted: false,
    },
  ];

  return (
    <RevealSection
      id="pricing"
      staggerSec={GRID_STAGGER_SEC}
      className="scroll-mt-[84px] max-w-[1200px] mx-auto px-5 sm:px-10 py-20 sm:py-24 border-t border-[#1A2A24]"
    >
      <RevealItem index={0} className="flex flex-col gap-3.5 mb-3">
        <div className={`font-mono text-xs tracking-[2px] text-sage uppercase ${bn}`}>
          {t('landing.pricing_eyebrow')}
        </div>
        <h2
          className={`m-0 font-grotesk font-bold text-[32px] sm:text-[48px] leading-[1.1] tracking-[-1.5px] text-ink-1 text-balance ${bn}`}
        >
          {t('landing.pricing_h2_prefix')}{' '}
          <span className="font-serif-accent italic font-normal text-[1.12em] tracking-[-0.5px] text-brand">
            {t('landing.pricing_h2_accent')}
          </span>
        </h2>
      </RevealItem>

      <RevealItem index={1} className="flex flex-wrap gap-4 items-center justify-between mb-10">
        <p className={`text-[17px] text-ink-2 ${bn}`}>
          {isBdt ? t('landing.pricing_note_bdt') : t('landing.pricing_note_usd')}
        </p>

        <div
          role="group"
          aria-label={t('landing.pricing_currency_aria')}
          className="flex gap-1 bg-canvas border border-line rounded-[10px] p-1"
        >
          <button
            type="button"
            onClick={() => setCurrency('USD')}
            aria-pressed={!isBdt}
            className={`landing-btn min-h-[44px] px-[18px] rounded-[7px] text-sm font-semibold cursor-pointer tabular-nums ${
              !isBdt ? 'bg-brand text-brand-fg' : 'bg-transparent text-ink-2 landing-btn-ghost'
            }`}
          >
            $ USD
          </button>
          <button
            type="button"
            onClick={() => setCurrency('BDT')}
            aria-pressed={isBdt}
            className={`landing-btn min-h-[44px] px-[18px] rounded-[7px] text-sm font-semibold cursor-pointer tabular-nums ${
              isBdt ? 'bg-brand text-brand-fg' : 'bg-transparent text-ink-2 landing-btn-ghost'
            }`}
          >
            ৳ BDT
          </button>
        </div>
      </RevealItem>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {plans.map((p, idx) => {
          const ctaClass = `landing-btn mt-auto text-center font-semibold text-[15px] py-3.5 px-4 rounded-[10px] ${bn} ${
            p.highlighted
              ? 'landing-btn-primary bg-brand text-brand-fg'
              : 'landing-btn-surface bg-surface-2 border border-line text-ink-1'
          }`;

          return (
            <RevealItem
              key={p.id}
              index={idx + 2}
              className={`border rounded-2xl p-7 flex flex-col gap-3.5 ${
                p.highlighted ? 'border-brand bg-brand-soft' : 'border-line bg-transparent'
              }`}
            >
              <div className="text-base font-semibold text-ink-1">{p.name}</div>

              <div className="flex items-baseline gap-1.5">
                <span
                  className={`font-grotesk font-bold text-ink-1 whitespace-nowrap tabular-nums leading-[52px] ${
                    isBdt ? 'text-[34px]' : 'text-[40px]'
                  }`}
                >
                  {p.price}
                </span>
                {p.per && (
                  <span className={`text-sm text-ink-3 whitespace-nowrap tabular-nums ${bn}`}>
                    {p.per}
                  </span>
                )}
              </div>

              <ul className={`text-sm leading-[1.7] text-ink-2 tabular-nums space-y-0.5 ${bn}`}>
                {p.limits.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>

              {p.external ? (
                <a href={p.href} className={ctaClass}>
                  {p.cta}
                </a>
              ) : (
                <Link href={p.href} className={ctaClass}>
                  {p.cta}
                </Link>
              )}
            </RevealItem>
          );
        })}
      </div>
    </RevealSection>
  );
}
