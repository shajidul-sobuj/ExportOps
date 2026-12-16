import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import FaqAccordion from '@/components/public/FaqAccordion';
import { LANDING_FAQS, buildFaqJsonLd, resolveFaqIdFromHash } from '@/lib/faq-data';

describe('FAQ data, structured data & SSR markup', () => {
  it('assigns unique, stable, semantic IDs to every FAQ item', () => {
    const ids = LANDING_FAQS.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(id).toMatch(/^[a-z0-9-]+$/);
    }
  });

  it('builds FAQPage JSON-LD matching the exact questions and answers shown', () => {
    const ld = buildFaqJsonLd(LANDING_FAQS);
    expect(ld['@context']).toBe('https://schema.org');
    expect(ld['@type']).toBe('FAQPage');
    expect(ld.mainEntity).toHaveLength(LANDING_FAQS.length);

    LANDING_FAQS.forEach((item, idx) => {
      expect(ld.mainEntity[idx]['@type']).toBe('Question');
      expect(ld.mainEntity[idx].name).toBe(item.question);
      expect(ld.mainEntity[idx].acceptedAnswer['@type']).toBe('Answer');
      expect(ld.mainEntity[idx].acceptedAnswer.text).toBe(item.answer);
    });
  });

  it('resolves URL fragments to stable FAQ IDs', () => {
    expect(resolveFaqIdFromHash('#data-privacy', LANDING_FAQS)).toBe('data-privacy');
    expect(resolveFaqIdFromHash('#faq-trigger-pilot-billing', LANDING_FAQS)).toBe('pilot-billing');
    expect(resolveFaqIdFromHash('#faq-panel-ocr-bengali', LANDING_FAQS)).toBe('ocr-bengali');
    expect(resolveFaqIdFromHash('#unknown-question', LANDING_FAQS)).toBeNull();
    expect(resolveFaqIdFromHash('', LANDING_FAQS)).toBeNull();
  });

  it('includes all answers in SSR HTML with button-in-heading ARIA bindings and Open all control', () => {
    const html = renderToStaticMarkup(
      React.createElement(FaqAccordion, {
        items: LANDING_FAQS,
        supportEmail: 'sajidislam1405@gmail.com',
      }),
    );

    expect(html).toContain('id="faq-heading"');
    expect(html).toContain('>FAQ<');
    expect(html).toContain('Open all');
    expect(html).toContain('Still need help?');
    expect(html).toContain('mailto:sajidislam1405@gmail.com');

    for (const item of LANDING_FAQS) {
      expect(html).toContain(`id="${item.id}"`);
      expect(html).toContain(`id="faq-trigger-${item.id}"`);
      expect(html).toContain(`aria-controls="faq-panel-${item.id}"`);
      expect(html).toContain(`id="faq-panel-${item.id}"`);
      expect(html).toContain(`aria-labelledby="faq-trigger-${item.id}"`);
      expect(html).toContain('role="region"');
      // Answers are present in the initial HTML, never loaded on click
      expect(html).toContain(item.answer.slice(0, 40));
    }
  });
});
