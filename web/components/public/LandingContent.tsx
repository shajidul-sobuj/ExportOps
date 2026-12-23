'use client';

import React from 'react';
import Link from 'next/link';
import DemoWorkspaceButton from '@/components/public/DemoWorkspaceButton';
import LandingDemoCard from '@/components/public/LandingDemoCard';
import LandingFilmSection from '@/components/public/LandingFilmSection';
import LandingPricing from '@/components/public/LandingPricing';
import { useLanguage } from '@/components/domain/LanguageContext';

export default function LandingContent() {
  const { t, locale } = useLanguage();
  const bn = locale === 'bn' ? 'font-bengali leading-relaxed' : '';

  const howSteps = [
    {
      num: '01',
      title: t('landing.how_step1_title'),
      body: t('landing.how_step1_body'),
    },
    {
      num: '02',
      title: t('landing.how_step2_title'),
      body: t('landing.how_step2_body'),
    },
    {
      num: '03',
      title: t('landing.how_step3_title'),
      body: t('landing.how_step3_body'),
    },
  ];

  return (
    <div className="dark-stage bg-canvas text-[#E8EFEA]">
      {/* 1. Hero */}
      <section
        id="top"
        className="scroll-mt-[84px] max-w-[1200px] mx-auto px-5 sm:px-10 pt-14 sm:pt-[72px] pb-10 sm:pb-12 flex flex-col items-center text-center gap-6"
      >
        <div className={`font-mono text-xs tracking-[2px] text-sage uppercase text-balance landing-rise ${bn}`}>
          {t('landing.hero_eyebrow')
            .split(' · ')
            .map((part, i) => (
              <span key={part} className="block sm:inline">
                {i > 0 && <span className="hidden sm:inline" aria-hidden="true">{' · '}</span>}
                {part}
              </span>
            ))}
        </div>

        <h1
          className={`m-0 font-grotesk font-bold text-[44px] sm:text-[64px] lg:text-[84px] leading-[1.02] tracking-[-1.5px] sm:tracking-[-3px] text-ink-1 max-w-[980px] landing-rise landing-d1 ${bn}`}
        >
          {t('landing.hero_h1_line1')}
          <br />
          <span className="font-serif-accent italic font-normal text-[1.12em] tracking-[-1px] text-brand">
            {t('landing.hero_h1_line2')}
          </span>
        </h1>

        <p
          className={`m-0 text-base sm:text-[19px] leading-[1.6] text-ink-2 max-w-[640px] landing-rise landing-d2 ${bn}`}
        >
          {t('landing.hero_sub_before_bn')}{' '}
          <span lang="bn" className="font-bengali leading-relaxed text-sage">
            বাংলা
          </span>
          {locale === 'bn' ? ' ' : ''}
          {t('landing.hero_sub_after_bn')}
        </p>

        <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 justify-center mt-2 w-full max-w-sm sm:max-w-none sm:w-auto landing-rise landing-d3">
          <Link
            href="/signup"
            className={`inline-flex items-center justify-center bg-brand hover:bg-brand-hover text-brand-fg font-semibold text-base px-[26px] py-4 rounded-xl transition-colors ${bn}`}
          >
            {t('landing.hero_cta_pilot')}
          </Link>

          <a
            href="#film"
            className={`inline-flex items-center justify-center gap-2.5 border border-line-strong hover:border-brand text-ink-1 font-medium text-base px-[26px] py-4 rounded-xl transition-colors ${bn}`}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M8 5v14l11-7z" />
            </svg>
            <span>{t('landing.hero_cta_watch')}</span>
          </a>

          <DemoWorkspaceButton
            variant="landing"
            label={t('landing.hero_cta_demo')}
            showIcon={false}
            className="w-full sm:w-auto"
            wrapperClassName="flex flex-col items-stretch sm:items-center gap-1.5"
          />
        </div>
      </section>

      {/* 2. Interactive Demo Card */}
      <LandingDemoCard />

      {/* 3. Film Section */}
      <LandingFilmSection />

      {/* 4. How it works (3 steps) */}
      <section
        id="how"
        className="scroll-mt-[84px] max-w-[1200px] mx-auto px-5 sm:px-10 py-20 sm:py-24 border-t border-[#1A2A24] landing-reveal"
      >
        <h2
          className={`m-0 mb-12 font-grotesk font-bold text-[32px] sm:text-[48px] leading-[1.1] tracking-[-1.5px] text-ink-1 max-w-[880px] text-balance ${bn}`}
        >
          {t('landing.how_h2_main')}{' '}
          <span className="text-ink-3 whitespace-nowrap">{t('landing.how_h2_muted')}</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {howSteps.map((step) => (
            <div
              key={step.num}
              className="border border-line rounded-2xl p-7 flex flex-col gap-3"
            >
              <div className="font-mono tabular-nums text-[40px] leading-none text-brand">
                {step.num}
              </div>
              <h3 className={`text-[20px] font-semibold text-ink-1 ${bn}`}>{step.title}</h3>
              <p className={`text-[15px] leading-[1.6] text-ink-2 ${bn}`}>{step.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Bangla Showcase */}
      <section
        id="bangla"
        className="scroll-mt-[84px] max-w-[1200px] mx-auto px-5 sm:px-10 py-20 sm:py-24 border-t border-[#1A2A24] grid grid-cols-1 lg:grid-cols-2 gap-12 items-center landing-reveal"
      >
        <div className="flex flex-col gap-[18px] min-w-0">
          <div className={`font-mono text-xs tracking-[2px] text-sage uppercase ${bn}`}>
            {t('landing.bangla_eyebrow_prefix')}{' '}
            <span lang="bn" className="font-bengali leading-relaxed">
              বাংলা
            </span>
          </div>
          <h2
            className={`m-0 font-grotesk font-bold text-[32px] sm:text-[48px] leading-[1.1] tracking-[-1.5px] text-ink-1 ${bn}`}
          >
            {t('landing.bangla_h2')}
          </h2>
          <p className={`m-0 text-[17px] leading-[1.6] text-ink-2 ${bn}`}>
            {t('landing.bangla_body')}
          </p>
        </div>

        <div className="border border-line rounded-2xl bg-surface-1 p-6 flex flex-col gap-3 min-w-0">
          <div className="flex justify-between items-center gap-3 p-3.5 rounded-[10px] bg-canvas">
            <span className={`text-[13px] text-ink-3 shrink-0 ${bn}`}>
              {t('landing.bangla_row_exporter')}
            </span>
            <span
              lang="bn"
              className="font-bengali leading-relaxed text-base text-ink-1 text-right"
            >
              স্যাম্পল গার্মেন্টস লিমিটেড
            </span>
          </div>

          <div className="flex justify-between items-center gap-3 p-3.5 rounded-[10px] bg-canvas">
            <span className={`text-[13px] text-ink-3 shrink-0 ${bn}`}>
              {t('landing.bangla_row_address')}
            </span>
            <span
              lang="bn"
              className="font-bengali leading-relaxed text-base text-ink-1 text-right"
            >
              আশুলিয়া, সাভার, ঢাকা
            </span>
          </div>

          <div className="flex justify-between items-center gap-3 p-3.5 rounded-[10px] bg-canvas">
            <span className={`text-[13px] text-ink-3 shrink-0 ${bn}`}>
              {t('landing.bangla_row_quantity')}
            </span>
            <span className="font-mono tabular-nums text-[15px] text-ink-1 text-right">
              6,000 PCS{' '}
              <span lang="bn" className="font-bengali text-sage">
                (৬,০০০)
              </span>
            </span>
          </div>
        </div>
      </section>

      {/* 6. Pricing */}
      <LandingPricing />

      {/* 7. Final CTA Card */}
      <section className="scroll-mt-[84px] max-w-[1200px] mx-auto px-5 sm:px-10 pt-20 sm:pt-24 pb-24 sm:pb-[120px] border-t border-[#1A2A24] landing-reveal">
        <div className="border border-line-strong rounded-[24px] bg-surface-1 px-[clamp(20px,5vw,64px)] py-[clamp(40px,7vw,80px)] text-center flex flex-col items-center gap-6 landing-card-shadow">
          <div
            className={`font-mono inline-flex items-center gap-2 text-xs tracking-[2px] text-sage uppercase px-3.5 py-1.5 border border-[#2C5A45] rounded-full bg-brand-soft ${bn}`}
          >
            <span className="w-2 h-2 rounded-full bg-brand" aria-hidden="true" />
            <span>{t('landing.cta_badge')}</span>
          </div>

          <h2
            className={`m-0 font-grotesk font-bold text-[32px] sm:text-[48px] lg:text-[60px] leading-[1.05] tracking-[-1.5px] sm:tracking-[-2px] text-ink-1 max-w-[820px] ${bn}`}
          >
            {t('landing.cta_h2_line1')}
            <br />
            <span className="font-serif-accent italic font-normal text-[1.12em] tracking-[-0.5px] text-brand">
              {t('landing.cta_h2_line2')}
            </span>
          </h2>

          <p className={`m-0 text-[17px] leading-[1.6] text-ink-2 max-w-[560px] ${bn}`}>
            {t('landing.cta_body_before_bn')}{' '}
            <span lang="bn" className="font-bengali leading-relaxed text-sage">
              বাংলা
            </span>
            {locale === 'bn' ? ' ' : ''}
            {t('landing.cta_body_after_bn')}
          </p>

          <div className="flex flex-wrap gap-3 justify-center">
            <Link
              href="/signup"
              className={`inline-flex items-center justify-center bg-brand hover:bg-brand-hover text-brand-fg font-semibold text-base px-[26px] py-4 rounded-xl transition-colors ${bn}`}
            >
              {t('landing.hero_cta_pilot')}
            </Link>

            <a
              href="#film"
              className={`inline-flex items-center justify-center gap-2.5 border border-line-strong hover:border-brand text-ink-1 font-medium text-base px-[26px] py-4 rounded-xl transition-colors ${bn}`}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M8 5v14l11-7z" />
              </svg>
              <span>{t('landing.hero_cta_watch')}</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
