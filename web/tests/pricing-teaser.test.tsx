import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import PricingTeaser, { COMPARISON_TIERS } from '@/components/public/landing/PricingTeaser';
import { formatPlanPrice } from '@/lib/billing/plan-prices';
import { PLANS } from '@/lib/plans';

const render = (c: 'BDT' | 'USD') =>
  renderToStaticMarkup(React.createElement(PricingTeaser, { initialCurrency: c }));

describe('PricingTeaser', () => {
  it('keeps price strings in parity with /pricing', () => {
    expect(formatPlanPrice('starter', 'BDT')).toBe('BDT 6,000 / month');
    expect(formatPlanPrice('starter', 'USD')).toBe('USD 49 / month');
    expect(formatPlanPrice('growth', 'BDT')).toBe('BDT 15,500 / month');
    expect(formatPlanPrice('growth', 'USD')).toBe('USD 129 / month');
  });

  it('keeps exactly three plans with the same five feature rows in identical order', () => {
    expect(COMPARISON_TIERS).toHaveLength(3);
    const expectedKeys = COMPARISON_TIERS[0].features.map((f) => f.key);
    expect(expectedKeys).toHaveLength(5);

    for (const tier of COMPARISON_TIERS) {
      expect(tier.features.map((f) => f.key)).toEqual(expectedKeys);
    }

    // Middle card is recommended with an explicit suitability reason (not an unbacked popularity claim)
    expect(COMPARISON_TIERS[0].recommended).toBeUndefined();
    expect(COMPARISON_TIERS[1].recommended?.label).toBe('Recommended');
    expect(COMPARISON_TIERS[1].recommended?.reason).toContain('active LC teams');
    expect(COMPARISON_TIERS[2].recommended).toBeUndefined();
  });

  it.each(['BDT', 'USD'] as const)('renders %s prices, excl. tax, dashes for excluded rows, and Compare all features link', (c) => {
    const html = render(c);
    // Visible text (tags stripped): the price is split into amount + period spans for styling.
    const text = html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
    expect(text).toContain(formatPlanPrice('starter', c));
    expect(text).toContain(formatPlanPrice('growth', c));
    const other = c === 'BDT' ? 'USD' : 'BDT';
    expect(text).not.toContain(formatPlanPrice('starter', other));

    expect(html).toContain('excl. tax');
    expect(html).toContain('—');
    expect(html).toContain('Recommended');
    expect(html).not.toContain('Most popular');
    expect(html).toContain('Compare all features');
    expect(html).toContain('/pricing#compare');
    expect(html).toContain(`${PLANS.starter.shipmentsPerMonth} shipments / month`);
    expect(html).toContain(`${PLANS.starter.docsPerMonth} documents / month`);
    expect(html).toContain('WhatsApp Cloud API ready');
  });
});
