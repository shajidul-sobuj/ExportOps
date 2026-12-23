'use client';

import React, { useCallback, useState } from 'react';
import IntroFilmPlayer from '@/components/public/IntroFilmPlayer';
import { RevealItem, RevealSection } from '@/components/public/LandingMotion';
import { useLanguage } from '@/components/domain/LanguageContext';

function formatDuration(seconds: number): string {
  const total = Math.round(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default function LandingFilmSection() {
  const { t, locale } = useLanguage();
  const bn = locale === 'bn' ? 'font-bengali leading-relaxed' : '';
  const [durationLabel, setDurationLabel] = useState<string | null>(null);

  const handleDurationLoaded = useCallback((seconds: number) => {
    if (Number.isFinite(seconds) && seconds > 0) {
      setDurationLabel(formatDuration(seconds));
    }
  }, []);

  return (
    <RevealSection
      id="film"
      aria-label={t('landing.film_aria')}
      className="scroll-mt-[84px] max-w-[1200px] mx-auto px-5 sm:px-10 py-20 sm:py-24 border-t border-[#1A2A24] flex flex-col gap-8"
    >
      <RevealItem index={0} className="flex flex-wrap gap-4 items-end justify-between">
        <div className="flex flex-col gap-3.5 max-w-[640px]">
          <div className={`font-mono text-xs tracking-[2px] text-sage uppercase ${bn}`}>
            {t('landing.film_eyebrow')}
          </div>
          <h2
            className={`font-grotesk font-bold text-[32px] sm:text-[48px] leading-[1.1] tracking-[-1.5px] text-ink-1 ${bn}`}
          >
            {t('landing.film_h2_prefix')}{' '}
            <span className="font-serif-accent italic font-normal text-[1.12em] text-brand">
              {t('landing.film_h2_accent')}
            </span>
          </h2>
        </div>

        <div className={`font-mono tabular-nums text-[13px] text-ink-3 ${bn}`}>
          {durationLabel ? `${durationLabel} · ` : ''}
          {t('landing.film_meta_base')}
        </div>
      </RevealItem>

      <RevealItem
        index={1}
        className="w-full aspect-video border border-line-strong rounded-[20px] overflow-hidden bg-surface-1 landing-card-shadow"
      >
        <IntroFilmPlayer
          frameless
          posterScrim
          onDurationLoaded={handleDurationLoaded}
          captionStrip={t('landing.film_strip')}
        />
      </RevealItem>
    </RevealSection>
  );
}
