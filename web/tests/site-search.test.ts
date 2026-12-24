import { describe, expect, it } from 'vitest';
import { SITE_DIRECTORY, searchPublicSite } from '@/lib/site-search';

describe('Public site directory & search (404 + Sitemap)', () => {
  it('lists all core public routes in SITE_DIRECTORY', () => {
    const hrefs = SITE_DIRECTORY.map((entry) => entry.href);
    expect(hrefs).toContain('/');
    expect(hrefs).toContain('/pricing');
    expect(hrefs).toContain('/faq');
    expect(hrefs).toContain('/help');
    expect(hrefs).toContain('/privacy');
    expect(hrefs).toContain('/terms');
    expect(hrefs).toContain('/newsletter/unsubscribe');
  });

  it('finds pages, compliance rules, and Bengali FAQs by keyword', () => {
    expect(searchPublicSite('')).toEqual([]);

    const pricingMatches = searchPublicSite('pricing');
    expect(pricingMatches.some((r) => r.href === '/pricing')).toBe(true);

    const ruleMatches = searchPublicSite('R13');
    expect(ruleMatches.some((r) => r.href === '/help#R13' && r.kind === 'Rule')).toBe(true);

    const bengaliMatches = searchPublicSite('বাংলা');
    expect(bengaliMatches.length).toBeGreaterThan(0);

    const faqMatches = searchPublicSite('BondIQ');
    expect(faqMatches.some((r) => r.href === '/faq#bondiq-tracking' && r.kind === 'FAQ')).toBe(true);

    const missing = searchPublicSite('nonexistent-xyz-9999');
    expect(missing).toEqual([]);
  });
});
