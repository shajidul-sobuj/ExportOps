import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/',
}));

import LandingPage from '@/app/(public)/page';
import HeroSimulator from '@/components/public/HeroSimulator';
import ProductTour from '@/components/public/ProductTour';
import IntroFilmPlayer from '@/components/public/IntroFilmPlayer';
import MinimalFaq from '@/components/public/MinimalFaq';
import RuleCatalogueExplorer from '@/components/public/RuleCatalogueExplorer';
import PublicHeader from '@/components/public/PublicHeader';
import FooterNewsletter from '@/components/public/FooterNewsletter';

describe('Task U1 landing page & public component polish', () => {
  it('renders LandingPage with above-the-fold HeroSimulator, one-click demo buttons, image dimensions, semantic tokens, and clean copy', () => {
    const html = renderToStaticMarkup(React.createElement(LandingPage));

    // Above-the-fold live product proof in hero
    expect(html).toContain('id="live-demo"');
    expect(html).toContain('Before Fix');
    expect(html).toContain('After Fix');

    // One-click Demo Workspace CTA buttons (not /login links)
    expect(html).toContain('Open Demo Workspace');
    expect(html).not.toMatch(/href="\/login"[^>]*>[^<]*Open Demo Workspace/);

    // Explicit dimensions + priority/lazy loading on images
    expect(html).toContain('src="/images/hero-vessel.jpg"');
    expect(html).toContain('width="1376"');
    expect(html).toContain('height="768"');
    expect(html).toContain('fetchPriority="high"');
    expect(html).toContain('loading="lazy"');

    // H1 typography & Bengali lang boundary
    expect(html).toContain('text-balance');
    expect(html).toContain('tracking-[-0.03em]');
    expect(html).not.toContain('lang="bn" class="font-bengali">English +');
    expect(html).toContain('<span lang="bn" class="font-bengali leading-relaxed">বাংলা</span>');

    // Specific pricing CTA copy & concise time string
    expect(html).toContain('Compare Starter Plan');
    expect(html).toContain('Compare Growth Plan');
    expect(html).not.toContain('>View details<');
    expect(html).toContain('in 2 minutes');
    expect(html).not.toContain('in two minutes');

    // No raw dark-only tokens or internal copy
    expect(html).not.toContain('bg-white/[0.06]');
    expect(html).not.toContain('bg-white dark:bg-[#121417]');
    expect(html).not.toContain('Appendix B fixture');
    expect(html).not.toContain('(sample)');
  });

  it('renders HeroSimulator with aria-pressed, semantic tokens, and transition-[width]', () => {
    const html = renderToStaticMarkup(React.createElement(HeroSimulator, { id: 'live-demo' }));

    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain('transition-[width]');
    expect(html).not.toContain('transition-all');
    expect(html).toContain('text-err');
    expect(html).toContain('text-brand');
    expect(html).not.toContain('bg-rose-500');
    expect(html).not.toContain('bg-emerald-500');
  });

  it('renders ProductTour with ARIA tabpanel bindings, semantic tokens, and no internal copy', () => {
    const html = renderToStaticMarkup(React.createElement(ProductTour));

    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tab"');
    expect(html).toContain('aria-controls="');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('aria-labelledby="');
    expect(html).toContain('Sample shipment preview');
    expect(html).not.toContain('Appendix B fixture');
    expect(html).not.toContain('text-rose-400');
    expect(html).not.toContain('text-amber-300');
    expect(html).not.toContain('text-emerald-400');
    expect(html).not.toContain('text-indigo-200');
  });

  it('renders IntroFilmPlayer with poster, captions track, Pause/Play control, and transition-colors', () => {
    const html = renderToStaticMarkup(React.createElement(IntroFilmPlayer));

    expect(html).toContain('poster="/images/hero-poster.jpg"');
    expect(html).toContain('<track kind="captions" src="/videos/exportops-intro.vtt"');
    expect(html).toContain('aria-label="Play overview video"');
    expect(html).toContain('aria-label="Turn sound on"');
    expect(html).toContain('transition-colors');
    expect(html).not.toContain('transition-all');
  });

  it('renders MinimalFaq with aria-controls, region panels, and non-all transitions', () => {
    const html = renderToStaticMarkup(React.createElement(MinimalFaq));

    expect(html).toContain('aria-controls="');
    expect(html).toContain('role="region"');
    expect(html).toContain('transition-[grid-template-rows,opacity]');
    expect(html).not.toContain('transition-all');
  });

  it('renders RuleCatalogueExplorer with aria-pressed and semantic tokens', () => {
    const html = renderToStaticMarkup(React.createElement(RuleCatalogueExplorer));

    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain('bg-brand text-brand-fg');
    expect(html).not.toContain('bg-emerald-600');
    expect(html).not.toContain('text-rose-700');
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
    expect(html).toMatch(/<label[^>]*for="footer-newsletter-consent"[^>]*>\s*<input[^>]*id="footer-newsletter-consent"/);
  });
});
