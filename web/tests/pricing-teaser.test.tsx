import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import PricingTeaser from '@/components/public/landing/PricingTeaser';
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

  it.each(['BDT', 'USD'] as const)('renders %s prices and plan limits', (c) => {
    const html = render(c);
    expect(html).toContain(formatPlanPrice('starter', c));
    expect(html).toContain(formatPlanPrice('growth', c));
    const other = c === 'BDT' ? 'USD' : 'BDT';
    expect(html).not.toContain(formatPlanPrice('starter', other));
    expect(html).toContain(`${PLANS.starter.shipmentsPerMonth} shipments / month`);
    expect(html).toContain(`${PLANS.starter.docsPerMonth} documents / month`);
    expect(html).toContain('WhatsApp Cloud API ready');
  });
});
