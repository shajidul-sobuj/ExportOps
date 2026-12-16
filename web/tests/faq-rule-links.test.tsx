import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import FaqAccordion from '@/components/public/FaqAccordion';
import HelpPage from '@/app/(public)/help/page';
import { LANDING_FAQS, buildFaqJsonLd, ruleHelpHref } from '@/lib/faq-data';
import { RULE_IDS } from '@/lib/discrepancies/rule-catalogue';
import { RULE_TITLES } from '@/lib/discrepancies/rule-help';

// Vitest compiles JSX with the classic runtime; the Next page module relies on the automatic one.
(globalThis as { React?: typeof React }).React = React;

const bankFiling = LANDING_FAQS.find((item) => item.id === 'bank-filing')!;

describe('FAQ per-rule deep links', () => {
  it('lists every rule id on the bank-filing FAQ, sourced from the catalogue', () => {
    expect(bankFiling.relatedRules).toEqual(RULE_IDS);
    expect(RULE_IDS).toHaveLength(28);
    expect(ruleHelpHref('R13')).toBe('/help#R13');
  });

  it('renders 28 rule chips linking to /help#R01../help#R28 with accessible names', () => {
    const html = renderToStaticMarkup(<FaqAccordion items={[bankFiling]} />);
    const hrefs = [...html.matchAll(/href="\/help#(R\d{2})"/g)].map((m) => m[1]);
    expect([...hrefs].sort()).toEqual(RULE_IDS);
    // Each link's visible text is its accessible name: "R13: <title>".
    const names = [...html.matchAll(/<a [^>]*href="\/help#R\d{2}"[^>]*>(.*?)<\/a>/g)].map((m) =>
      m[1].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#x27;/g, "'").replace(/&quot;/g, '"'),
    );
    expect([...names].sort()).toEqual(RULE_IDS.map((id) => `${id}: ${RULE_TITLES[id]}`));
    // The "Browse all" link stays.
    expect(html).toContain('href="/help#rules"');
    expect(html).toContain('Browse all 28 compliance rules');
  });

  it('keeps rule chips out of FAQPage JSON-LD', () => {
    const json = JSON.stringify(buildFaqJsonLd(LANDING_FAQS));
    expect(json).not.toContain('/help#R');
    expect(json).not.toContain('relatedRules');
  });

  it('gives every rule on /help an id target and a shareable # anchor', () => {
    const html = renderToStaticMarkup(<HelpPage />);
    for (const id of RULE_IDS) {
      expect(html).toContain(`id="${id}"`);
      expect(html).toMatch(new RegExp(`<a href="#${id}"[^>]*aria-label="Link to ${id}"`));
    }
  });
});
