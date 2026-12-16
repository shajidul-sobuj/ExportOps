import { describe, expect, it } from 'vitest';
import { DEFAULT_PLAN_PRICES, formatPlanPrice, getPlanAmount } from '@/lib/billing/plan-prices';
import { getPlanAmount as checkoutAmount } from '@/lib/billing/sslcommerz';
import { missingSiteConfig, siteValue, SITE_CONFIG } from '@/lib/site-config';

describe('plan prices (single source)', () => {
  it('advertised prices equal what checkout charges', () => {
    expect(checkoutAmount).toBe(getPlanAmount);
    expect(formatPlanPrice('starter', 'USD')).toBe(`USD ${DEFAULT_PLAN_PRICES.starter.monthlyUsd} / month`);
    expect(getPlanAmount('starter', 'USD')).toBe(49);
    expect(getPlanAmount('starter', 'BDT')).toBe(6000);
    expect(getPlanAmount('growth', 'USD')).toBe(129);
    expect(getPlanAmount('growth', 'BDT')).toBe(15500);
  });

  it('enterprise is a custom quote with no fixed price', () => {
    expect(getPlanAmount('enterprise', 'USD')).toBeNull();
    expect(getPlanAmount('enterprise', 'BDT')).toBeNull();
    expect(formatPlanPrice('enterprise', 'BDT')).toBe('Custom');
  });

  it('plan summaries reflect the plan limits', () => {
    expect(DEFAULT_PLAN_PRICES.starter.summary).toBe('100 shipments/mo · 500 docs/mo · 5 seats');
    expect(DEFAULT_PLAN_PRICES.growth.summary).toBe('500 shipments/mo · 2,500 docs/mo · 15 seats');
  });
});

describe('site config', () => {
  it('has every business detail filled in for launch', () => {
    expect(missingSiteConfig()).toEqual([]);
    expect(siteValue('legalName')).toBe('ExportOps (by Team Extokened)');
    expect(siteValue('registeredAddress')).toBe('Dhaka, Bangladesh');
    expect(siteValue('supportEmail')).toMatch(/^[^@\s]+@[^@\s]+\.[a-z]+$/);
  });

  it('names the live hosting regions on the privacy page', () => {
    expect(SITE_CONFIG.hosting.database).toContain('ap-northeast-1');
    expect(SITE_CONFIG.hosting.worker).toContain('Korea Central');
    expect(SITE_CONFIG.hosting.web).toContain('Vercel');
  });
});
