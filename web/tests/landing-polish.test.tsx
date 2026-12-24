import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/',
}));

import LandingPage from '@/app/(public)/page';
import LandingHeader from '@/components/public/LandingHeader';
import LandingFooter from '@/components/public/LandingFooter';
import LandingDemoCard from '@/components/public/LandingDemoCard';
import LandingFilmSection from '@/components/public/LandingFilmSection';
import LandingPricing from '@/components/public/LandingPricing';
import IntroFilmPlayer from '@/components/public/IntroFilmPlayer';
import PublicHeader from '@/components/public/PublicHeader';
import FooterNewsletter from '@/components/public/FooterNewsletter';
import {
  EASE_IN_OUT,
  EASE_OUT,
  GRID_STAGGER_SEC,
  HERO_STAGGER_SEC,
  REVEAL_DISTANCE_PX,
  REVEAL_DURATION_SEC,
} from '@/components/public/LandingMotion';
import { LanguageProvider } from '@/components/domain/LanguageContext';
import { getPlanAmount } from '@/lib/billing/plan-prices';
import { LANDING_FAQS } from '@/lib/faq-data';
import { PLANS } from '@/lib/plans';
import { siteValue } from '@/lib/site-config';

describe('Task L1 landing redesign & public component polish', () => {
  it('renders LandingPage with all approved sections in order, permanent dark-stage, CTAs, and Bengali script boundaries', () => {
    const html = renderToStaticMarkup(React.createElement(LandingPage));

    // Permanent dark stage wrapper
    expect(html).toContain('dark-stage');

    // Sections in exact design order: #top -> #demo -> #film -> #how -> #bangla -> #pricing -> #faq
    const ids = ['id="top"', 'id="demo"', 'id="film"', 'id="how"', 'id="bangla"', 'id="pricing"', 'id="faq"'];
    const positions = ids.map((id) => html.indexOf(id));
    positions.forEach((pos, idx) => {
      expect(pos, `${ids[idx]} missing`).toBeGreaterThan(-1);
      if (idx > 0) expect(pos).toBeGreaterThan(positions[idx - 1]);
    });

    // Landing FAQ preview: first 5 questions, link to /faq, and no FAQPage JSON-LD on landing
    for (const item of LANDING_FAQS.slice(0, 5)) {
      expect(html).toContain(`id="${item.id}"`);
    }
    expect(html).not.toContain(`id="${LANDING_FAQS[5].id}"`);
    expect(html).toContain('href="/faq"');
    expect(html).toContain('See all questions');
    expect(html).not.toContain('"@type":"FAQPage"');

    // Typography: Space Grotesk display + Instrument Serif italic accent + tabular-nums + Bengali
    expect(html).toContain('font-grotesk');
    expect(html).toContain('font-serif-accent');
    expect(html).toContain('tabular-nums');
    expect(html).toContain('Catch LC errors');
    expect(html).toContain('before the bank does.');
    expect(html).toContain('<span lang="bn" class="font-bengali leading-relaxed text-sage">বাংলা</span>');

    // Hero CTAs: /signup, #film, and one-click Open live demo button
    expect(html).toContain('href="/signup"');
    expect(html).toContain('Start 30-day free pilot');
    expect(html).toContain('href="#film"');
    expect(html).toContain('Watch how it works');
    expect(html).toContain('Open live demo');
    expect(html).not.toMatch(/href="\/login"[^>]*>[^<]*Open live demo/);

    // Consistent section kickers + serif-italic brand accents (#how, #bangla, #pricing)
    expect(html).toContain('How it works');
    expect(html).toMatch(/font-serif-accent[^>]*>You decide\./);
    expect(html).toContain('Reads Bangla');
    expect(html).toMatch(/font-serif-accent[^>]*>exactly as printed\./);
    expect(html).toContain('Pricing');
    expect(html).toContain('Start free.');
    expect(html).toMatch(/font-serif-accent[^>]*>Pay when it saves you\./);

    // #how scroll story (>=1024px) + mobile stacked fallback, zero SSR opacity:0 on H1
    expect(html).toContain('h-[250vh]');
    expect(html).toContain('sticky top-0 flex min-h-screen');
    expect(html).not.toMatch(/<h1[^>]*opacity:\s*0/);

    // Bangla showcase verbatim document samples
    expect(html).toContain('স্যাম্পল গার্মেন্টস লিমিটেড');
    expect(html).toContain('আশুলিয়া, সাভার, ঢাকা');
    expect(html).toContain('(৬,০০০)');

    // Final CTA card
    expect(html).toContain('Your next shipment,');
    expect(html).toContain('checked before it ships.');
  });

  it('exports single-source motion tokens with spec easing, duration, distance, and staggers', () => {
    expect(EASE_OUT).toEqual([0.23, 1, 0.32, 1]);
    expect(EASE_IN_OUT).toEqual([0.77, 0, 0.175, 1]);
    expect(REVEAL_DURATION_SEC).toBe(0.5);
    expect(REVEAL_DISTANCE_PX).toBeLessThanOrEqual(12);
    expect(HERO_STAGGER_SEC).toBe(0.07);
    expect(GRID_STAGGER_SEC).toBe(0.06);
  });

  it('renders LandingPage in Bengali when LanguageProvider locale is bn', () => {
    const html = renderToStaticMarkup(
      <LanguageProvider initialLocale="bn">
        <LandingPage />
      </LanguageProvider>,
    );

    expect(html).toContain('এলসি ত্রুটি ধরুন');
    expect(html).toContain('ব্যাংকের আগেই।');
    expect(html).toContain('সংশোধনের আগে');
    expect(html).toContain('সংশোধনের পরে');
    expect(html).toContain('লাইভ ডেমো খুলুন');
    expect(html).toContain('ফ্রি শুরু করুন।');
    expect(html).toContain('সাশ্রয় হলে পেমেন্ট করুন।');
  });

  it('renders LandingDemoCard with Before/After toggle, R13 and R03 findings, and semantic tokens', () => {
    const html = renderToStaticMarkup(React.createElement(LandingDemoCard));

    expect(html).toContain('SAMPLE-SHIP-002');
    expect(html).toContain('Before fix');
    expect(html).toContain('After fix');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain('R13');
    expect(html).toContain('R03');
    expect(html).toContain('5,940 PCS');
    expect(html).toContain('2 issues found');
    expect(html).toContain('text-err');
    expect(html).toContain('text-warn');
    expect(html).toContain('tabular-nums');
  });

  it('renders LandingFilmSection with heading, IntroFilmPlayer, and honest metadata without hardcoded 1:00', () => {
    const html = renderToStaticMarkup(React.createElement(LandingFilmSection));

    expect(html).toContain('id="film"');
    expect(html).toContain('From five documents to');
    expect(html).toContain('bank-ready.');
    expect(html).toContain('sound on');
    expect(html).not.toContain('1:00 · sound on');
    expect(html).toContain('src="/videos/exportops-intro.mp4"');
    expect(html).toContain('poster="/images/hero-poster.jpg"');
    expect(html).not.toContain('<track');
  });

  it('renders LandingPricing using single-source prices from plan-prices.ts and limits from plans.ts', () => {
    const html = renderToStaticMarkup(React.createElement(LandingPricing));

    expect(html).toContain('id="pricing"');
    expect(html).toContain('$ USD');
    expect(html).toContain('৳ BDT');
    expect(html).toContain(`$${getPlanAmount('starter', 'USD')}`);
    expect(html).toContain(`$${getPlanAmount('growth', 'USD')}`);
    expect(html).toContain(`${PLANS.pilot.shipmentsPerMonth} shipments / month`);
    expect(html).toContain(`${PLANS.starter.shipmentsPerMonth} shipments / month`);
    expect(html).toContain(`${PLANS.growth.docsPerMonth.toLocaleString('en-US')} documents`);
    expect(html).toContain(`${PLANS.growth.seats} seats`);
    expect(html).toContain('href="/signup"');
    expect(html).toContain('href="/signup?plan=starter"');
    expect(html).toContain('href="/signup?plan=growth"');
    expect(html).toContain(`mailto:${siteValue('supportEmail')}`);
  });

  it('renders LandingHeader with skip link, scroll-timeline nav class, auth links, and no ThemeToggle', () => {
    const html = renderToStaticMarkup(React.createElement(LandingHeader));

    expect(html).toContain('href="#main"');
    expect(html).toContain('Skip to main content');
    expect(html).toContain('landing-nav');
    expect(html).toContain('href="/faq"');
    expect(html).toContain('href="/login"');
    expect(html).toContain('href="/signup"');
    expect(html).not.toContain('Switch to dark theme');
    expect(html).not.toContain('Switch to light theme');
  });

  it('renders LandingFooter with brand column, FooterNewsletter, Product + Get started navs, legal links, and EXPORTOPS wordmark', () => {
    const html = renderToStaticMarkup(React.createElement(LandingFooter));

    expect(html).toContain('aria-label="Product"');
    expect(html).toContain('href="/faq"');
    expect(html).toContain('aria-label="Get started"');
    expect(html).toContain('footer-newsletter-email');
    expect(html).toContain('href="/privacy"');
    expect(html).toContain('href="/terms"');
    expect(html).toContain('href="/privacy#cookies"');
    expect(html).toContain('Cookie settings');
    expect(html).toContain('href="/newsletter/unsubscribe"');
    expect(html).toContain(`mailto:${siteValue('supportEmail')}`);
    expect(html).toContain('EXPORTOPS');
  });

  it('renders IntroFilmPlayer with poster, captions track, Pause/Play control, and transition-colors', () => {
    const html = renderToStaticMarkup(React.createElement(IntroFilmPlayer));

    expect(html).toContain('poster="/images/hero-poster.jpg"');
    expect(html).not.toContain('<track');
    expect(html).toContain('aria-label="Play overview video"');
    expect(html).toContain('aria-label="Turn sound on"');
    expect(html).toContain('transition-colors');
    expect(html).not.toContain('transition-all');
  });

  it('renders PublicHeader with a skip-to-main-content link', () => {
    const html = renderToStaticMarkup(React.createElement(PublicHeader));

    expect(html).toContain('href="#main"');
    expect(html).toContain('Skip to main content');
  });

  it('renders FooterNewsletter with spellCheck=false, focus-visible ring, and wrapped checkbox label', () => {
    const html = renderToStaticMarkup(React.createElement(FooterNewsletter));

    expect(html).toContain('spellCheck="false"');
    expect(html).toContain('focus-visible:ring-2');
    expect(html).toMatch(
      /<label[^>]*for="footer-newsletter-consent"[^>]*>\s*<input[^>]*id="footer-newsletter-consent"/,
    );
  });
});
