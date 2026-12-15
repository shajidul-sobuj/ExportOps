import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  Briefcase,
  Building2,
  Check,
  CreditCard,
  Factory,
  Landmark,
  Package,
} from 'lucide-react';
import { PLANS } from '@/lib/plans';
import { DEFAULT_PLAN_PRICES, formatPlanPrice } from '@/lib/billing/plan-prices';
import { siteValue } from '@/lib/site-config';

const n = (v: number) => v.toLocaleString('en-US');

const TIERS = [
  {
    name: 'Pilot',
    icon: Package,
    price: 'Free for 30 days',
    description: 'Try ExportOps with your own shipping documents before committing.',
    features: [
      `${PLANS.pilot.shipmentsPerMonth} shipments / month`,
      `${PLANS.pilot.docsPerMonth} documents / month`,
      `${PLANS.pilot.seats} team seats`,
      'Full R01–R28 engine, B/L & UD OCR, BondIQ',
    ],
    cta: 'Start free 30-day pilot',
    href: '/signup',
    highlight: false,
  },
  {
    name: 'Starter',
    icon: Briefcase,
    badge: 'Most popular',
    price: formatPlanPrice('starter', 'USD'),
    priceAlt: `or BDT ${n(DEFAULT_PLAN_PRICES.starter.monthlyBdt ?? 0)} / month`,
    description: 'For small garment exporters shipping regularly against LCs.',
    features: [
      `${PLANS.starter.shipmentsPerMonth} shipments / month`,
      `${PLANS.starter.docsPerMonth} documents / month`,
      `${PLANS.starter.seats} team seats`,
      'Daily EN / বাংলা email & WhatsApp alerts',
      'Printable A4 Bank Submission Pack (PDF)',
    ],
    cta: 'Request Starter plan',
    href: '/signup',
    highlight: true,
  },
  {
    name: 'Growth',
    icon: Factory,
    price: formatPlanPrice('growth', 'USD'),
    priceAlt: `or BDT ${n(DEFAULT_PLAN_PRICES.growth.monthlyBdt ?? 0)} / month`,
    description: 'For growing factories and multi-line export documentation teams.',
    features: [
      `${PLANS.growth.shipmentsPerMonth} shipments / month`,
      `${n(PLANS.growth.docsPerMonth)} documents / month`,
      `${PLANS.growth.seats} team seats`,
      'Multi-factory / C&F workspace switcher',
      'Priority onboarding support',
    ],
    cta: 'Request Growth plan',
    href: '/signup',
    highlight: false,
  },
  {
    name: 'Enterprise / Agents',
    icon: Building2,
    price: 'Custom',
    description: 'For large exporters, buying houses, and C&F agents.',
    features: ['Unlimited shipments', 'Unlimited documents', 'Unlimited seats', 'Dedicated support'],
    cta: 'Contact us',
    href: '/signup',
    highlight: false,
  },
];

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'Starter, Growth and Enterprise plans for Bangladesh RMG exporters. 30-day pilot, prices in USD and BDT.',
  alternates: { canonical: '/pricing' },
};

export default function PricingPage() {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 space-y-12">
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D2E3AA]/45 dark:bg-[#41B784]/15 border border-brand/30 text-xs font-medium text-brand">
          <CreditCard className="w-3.5 h-3.5" />
          <span>Transparent RMG export plans</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold font-display tracking-[-0.025em] text-ink-1">
          Simple, predictable pricing
        </h1>
        <p className="text-sm sm:text-base text-ink-2">
          Start with a free 30-day pilot. Upgrade anytime from Settings via SSLCommerz (Card /
          bKash / Nagad) or printable A4 Proforma Invoice (bank transfer or bKash).
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {TIERS.map((t) => {
          const Icon = t.icon;
          return (
            <div
              key={t.name}
              className={`relative rounded-2xl p-6 flex flex-col justify-between space-y-6 border transition-colors ${
                t.highlight
                  ? 'bg-surface-1 border-brand/30 shadow-md ring-1 ring-focus/40'
                  : 'bg-surface-1 border-line hover:border-line-strong'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center ${
                      t.highlight
                        ? 'bg-[#D2E3AA]/45 dark:bg-[#41B784]/15 border-brand/30 text-brand'
                        : 'bg-surface-2 border-line text-ink-2'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </span>
                  {t.badge && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#D2E3AA]/50 dark:bg-[#41B784]/15 border border-brand/30 text-[11px] font-semibold text-brand">
                      {t.badge}
                    </span>
                  )}
                </div>

                <div>
                  <h2 className="text-lg font-bold font-display text-ink-1">{t.name}</h2>
                  <div className="mt-2 text-sm font-mono tabular-nums font-semibold text-brand">
                    {t.price}
                  </div>
                  {'priceAlt' in t && t.priceAlt && (
                    <div className="mt-0.5 text-xs tabular-nums text-ink-3">{t.priceAlt}</div>
                  )}
                  <p className="mt-2 text-xs text-ink-3 leading-relaxed">{t.description}</p>
                </div>

                <ul className="space-y-2.5 text-xs text-ink-2 pt-2 border-t border-line">
                  {t.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-brand shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href={t.href}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-4 text-xs font-semibold transition-colors ${
                  t.highlight
                    ? 'bg-brand hover:bg-brand-hover text-brand-fg'
                    : 'border border-line-strong bg-surface-2 hover:bg-surface-1 text-ink-1'
                }`}
              >
                <span>{t.cta}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          );
        })}
      </div>

      <section className="rounded-xl bg-surface-1 border border-line p-5 sm:p-6 space-y-2.5 text-sm text-ink-3">
        <h2 className="text-base font-semibold text-ink-1 flex items-center gap-2">
          <Landmark className="w-4 h-4 text-brand dark:text-brand" />
          <span>Billing &amp; payment instructions</span>
        </h2>
        <p>
          To upgrade, click <strong className="text-ink-1">Request upgrade</strong> in Settings to
          pay via SSLCommerz or generate an instant A4 Proforma / Tax Invoice (with your BIN/VAT
          number) for bank transfer or bKash settlement.
        </p>
        <p className="text-xs text-warn font-mono">
          {siteValue('paymentInstructions')}
        </p>
      </section>
    </div>
  );
}
