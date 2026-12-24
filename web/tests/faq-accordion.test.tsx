import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import FaqAccordion from '@/components/public/FaqAccordion';
import { LanguageProvider } from '@/components/domain/LanguageContext';
import {
  LANDING_FAQS,
  buildFaqJsonLd,
  getFaqs,
  resolveFaqIdFromHash,
} from '@/lib/faq-data';

// Vitest compiles JSX with the classic runtime; the Next page module relies on the automatic one.
(globalThis as { React?: typeof React }).React = React;

const mockGetLocale = vi.hoisted(() => vi.fn<() => Promise<'en' | 'bn'>>(async () => 'en'));

vi.mock('@/lib/i18n/server', () => ({
  getLocale: mockGetLocale,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/faq',
}));

import FaqPage, { metadata as faqMetadata } from '@/app/(public)/faq/page';

const BENGALI_SCRIPT = /[\u0980-\u09FF]/;
const BENGALI_DIGITS = /[\u09E6-\u09EF]/;

describe('FAQ data, structured data & SSR markup', () => {
  afterEach(() => {
    mockGetLocale.mockReset();
    mockGetLocale.mockResolvedValue('en');
  });

  it('assigns unique, stable, semantic IDs to every FAQ item and keeps LANDING_FAQS = getFaqs("en")', () => {
    const enFaqs = getFaqs('en');
    expect(LANDING_FAQS).toBe(enFaqs);
    expect(enFaqs.length).toBeGreaterThanOrEqual(9);

    const ids = enFaqs.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(id).toMatch(/^[a-z0-9-]+$/);
    }

    expect(ids).toContain('rules-documents');
    expect(ids).toContain('team-access');
    expect(ids).toContain('bondiq-tracking');
  });

  it('provides getFaqs("bn") with identical IDs, Bengali script, Latin digits, and zero accuracy claims', () => {
    const enFaqs = getFaqs('en');
    const bnFaqs = getFaqs('bn');

    expect(bnFaqs.map((item) => item.id)).toEqual(enFaqs.map((item) => item.id));

    for (const item of enFaqs) {
      expect(item.question.toLowerCase()).not.toContain('accurate');
      expect(item.question.toLowerCase()).not.toContain('accuracy');
      expect(item.answer.toLowerCase()).not.toContain('accurate');
      expect(item.answer.toLowerCase()).not.toContain('accuracy');
    }

    const ocrFaq = enFaqs.find((item) => item.id === 'ocr-bengali')!;
    expect(ocrFaq.question).toBe('How does extraction handle stamped scans and Bengali script?');

    for (const item of bnFaqs) {
      expect(BENGALI_SCRIPT.test(item.question), `${item.id} question`).toBe(true);
      expect(BENGALI_SCRIPT.test(item.answer), `${item.id} answer`).toBe(true);
      expect(BENGALI_DIGITS.test(item.question), `${item.id} bn digits in question`).toBe(false);
      expect(BENGALI_DIGITS.test(item.answer), `${item.id} bn digits in answer`).toBe(false);
      expect(item.question.toLowerCase()).not.toContain('accurate');
      expect(item.answer.toLowerCase()).not.toContain('accurate');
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
    expect(resolveFaqIdFromHash('#bondiq-tracking', LANDING_FAQS)).toBe('bondiq-tracking');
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

  it('renders /faq page with metadata, heading, FAQPage JSON-LD, every FAQ id, and only first item expanded', async () => {
    expect(faqMetadata.title).toBe('FAQ');
    expect(faqMetadata.alternates?.canonical).toBe('/faq');

    const tree = await FaqPage();
    const html = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">{tree}</LanguageProvider>,
    );

    expect(html).toContain('<h1');
    expect(html).toContain('Frequently asked questions');
    expect(html).toContain('type="application/ld+json"');

    const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    expect(ldMatch).not.toBeNull();
    const parsedLd = JSON.parse(ldMatch![1]);
    expect(parsedLd).toEqual(buildFaqJsonLd(LANDING_FAQS));

    LANDING_FAQS.forEach((item, idx) => {
      expect(html).toContain(`id="${item.id}"`);
      const expectedExpanded = idx === 0 ? 'true' : 'false';
      expect(html).toMatch(
        new RegExp(`id="faq-trigger-${item.id}"[^>]*aria-expanded="${expectedExpanded}"`),
      );
    });
  });

  it('renders /faq page in Bengali when locale is bn', async () => {
    mockGetLocale.mockResolvedValue('bn');

    const tree = await FaqPage();
    const html = renderToStaticMarkup(
      <LanguageProvider initialLocale="bn">{tree}</LanguageProvider>,
    );

    expect(html).toContain('সাধারণ জিজ্ঞাসা');
    expect(html).toContain('সব খুলুন');
    expect(html).toContain('আরও সহায়তা দরকার?');

    const bnFaqs = getFaqs('bn');
    for (const item of bnFaqs) {
      expect(html).toContain(`id="${item.id}"`);
    }
  });
});
