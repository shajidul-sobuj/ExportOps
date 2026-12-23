'use client';

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useScroll,
  useTransform,
} from 'framer-motion';
import { Check, FileText, Upload } from 'lucide-react';
import { useLanguage } from '@/components/domain/LanguageContext';
import { useHydratedReducedMotion } from '@/lib/hooks/use-hydrated-reduced-motion';

/** Strong ease-out for entrances, exits, and UI state transitions. */
export const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];
/** Strong ease-in-out for on-screen movement and morphing. */
export const EASE_IN_OUT: [number, number, number, number] = [0.77, 0, 0.175, 1];
/** Standard one-shot viewport reveal duration (seconds). */
export const REVEAL_DURATION_SEC = 0.5;
/** Maximum vertical translate distance for viewport reveals (px). */
export const REVEAL_DISTANCE_PX = 12;
/** Hero entrance stagger step (seconds). */
export const HERO_STAGGER_SEC = 0.07;
/** Card and row grid stagger step (seconds). */
export const GRID_STAGGER_SEC = 0.06;

let heroEntranceDone = false;

/**
 * Plays the hero entrance once per client session without causing SSR hydration mismatch.
 * Under prefers-reduced-motion CSS disables the keyframes immediately on first paint.
 */
export function useHeroFirstVisit(): boolean {
  const prefersReduced = useHydratedReducedMotion();
  const [shouldAnimate] = useState(() => !heroEntranceDone);

  useEffect(() => {
    const timer = setTimeout(() => {
      heroEntranceDone = true;
    }, 950);
    return () => {
      clearTimeout(timer);
      heroEntranceDone = true;
    };
  }, []);

  return shouldAnimate && !prefersReduced;
}

const HERO_DELAY_CLASSES = [
  'landing-hero-d0',
  'landing-hero-d1',
  'landing-hero-d2',
  'landing-hero-d3',
  'landing-hero-d4',
  'landing-hero-d5',
] as const;

export interface HeroMaskLineProps {
  step: 0 | 1 | 2;
  animate?: boolean;
  italic?: boolean;
  as?: 'span' | 'div';
  className?: string;
  innerClassName?: string;
  children: React.ReactNode;
}

/**
 * Masked rise from baseline for hero kicker and H1 lines.
 * Includes vertical (and italic horizontal) mask padding so descenders and Bengali matras never clip.
 * Never sets inline opacity:0 in SSR/no-JS.
 */
export function HeroMaskLine({
  step,
  animate = true,
  italic = false,
  as = 'span',
  className,
  innerClassName,
  children,
}: HeroMaskLineProps) {
  const Outer = as;
  const Inner = as;
  const maskPadding = italic
    ? 'block overflow-hidden pb-[0.2em] -mb-[0.2em] pt-[0.06em] -mt-[0.06em] px-[0.06em] -mx-[0.06em]'
    : 'block overflow-hidden pb-[0.18em] -mb-[0.18em] pt-[0.06em] -mt-[0.06em]';
  const motionClass = animate ? `landing-mask-rise ${HERO_DELAY_CLASSES[step]}` : '';

  return (
    <Outer className={`${maskPadding} ${className ?? ''}`.trim()}>
      <Inner className={`block ${motionClass} ${innerClassName ?? ''}`.trim()}>
        {children}
      </Inner>
    </Outer>
  );
}

type RevealState = 'ssr' | 'armed' | 'visible';

interface RevealContextValue {
  state: RevealState;
  prefersReduced: boolean;
  staggerSec: number;
  sectionRef: React.RefObject<HTMLElement | null>;
}

const fallbackSectionRef: React.RefObject<HTMLElement | null> = { current: null };

const RevealContext = createContext<RevealContextValue>({
  state: 'ssr',
  prefersReduced: false,
  staggerSec: GRID_STAGGER_SEC,
  sectionRef: fallbackSectionRef,
});

/**
 * Shared SSR-safe viewport reveal hook (fires once).
 * - SSR and first client paint return 'ssr' so markup NEVER has opacity:0 by default.
 * - After hydration, only elements currently below the viewport fold arm for entrance;
 *   elements already visible (or under prefers-reduced-motion) stay visible immediately.
 */
function useSafeViewportReveal(ref: React.RefObject<HTMLElement | null>): {
  state: RevealState;
  prefersReduced: boolean;
} {
  const prefersReduced = useHydratedReducedMotion();
  const [state, setState] = useState<RevealState>('ssr');
  const hasRevealedRef = useRef(false);

  useEffect(() => {
    if (prefersReduced || hasRevealedRef.current) {
      hasRevealedRef.current = true;
      setState('visible');
      return;
    }

    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      hasRevealedRef.current = true;
      setState('visible');
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.96) {
      hasRevealedRef.current = true;
      setState('visible');
      return;
    }

    setState('armed');

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            hasRevealedRef.current = true;
            setState('visible');
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin: '0px 0px -40px 0px', threshold: 0.02 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [prefersReduced, ref]);

  return { state, prefersReduced };
}

export interface RevealSectionProps {
  id?: string;
  'aria-label'?: string;
  className?: string;
  as?: 'section' | 'div';
  staggerSec?: number;
  children: React.ReactNode;
}

/**
 * Section wrapper that coordinates a one-shot 12px fade+rise viewport reveal for its children
 * without ever hiding SSR or no-JS content.
 */
export function RevealSection({
  id,
  'aria-label': ariaLabel,
  className,
  as = 'section',
  staggerSec = GRID_STAGGER_SEC,
  children,
}: RevealSectionProps) {
  const ref = useRef<HTMLElement | null>(null);
  const { state, prefersReduced } = useSafeViewportReveal(ref);

  const Tag = as;

  return (
    <RevealContext.Provider value={{ state, prefersReduced, staggerSec, sectionRef: ref }}>
      <Tag
        ref={ref as React.RefObject<never>}
        id={id}
        aria-label={ariaLabel}
        className={className}
      >
        {children}
      </Tag>
    </RevealContext.Provider>
  );
}

export interface RevealItemProps {
  index?: number;
  distance?: number;
  className?: string;
  children: React.ReactNode;
}

/**
 * Staggered child inside a RevealSection. Staggers by 60ms per index (default),
 * animates transform + opacity only, 0.5s EASE_OUT, max 12px translateY, once.
 * Renders fully visible on SSR (`initial={false}`).
 */
export function RevealItem({
  index = 0,
  distance = REVEAL_DISTANCE_PX,
  className,
  children,
}: RevealItemProps) {
  const { state, prefersReduced, staggerSec } = useContext(RevealContext);

  const clampedDistance = Math.min(distance, REVEAL_DISTANCE_PX);
  const isArmed = state === 'armed' && !prefersReduced;
  const delay = state === 'visible' && !prefersReduced ? index * staggerSec : 0;

  return (
    <motion.div
      initial={false}
      animate={isArmed ? { opacity: 0, y: clampedDistance } : { opacity: 1, y: 0 }}
      transition={
        isArmed || prefersReduced
          ? { duration: 0 }
          : { duration: REVEAL_DURATION_SEC, delay, ease: EASE_OUT }
      }
      className={className}
    >
      {children}
    </motion.div>
  );
}

export interface HowStepItem {
  num: string;
  title: string;
  body: string;
}

interface HowScrollStoryProps {
  steps: HowStepItem[];
}

function StepVisualStage({
  activeStep,
  r13Resolved,
  onToggleR13,
}: {
  activeStep: number;
  r13Resolved: boolean;
  onToggleR13: () => void;
}) {
  const { t, locale } = useLanguage();
  const bn = locale === 'bn' ? 'font-bengali leading-relaxed' : '';

  const stageLabels = [
    t('landing.how_visual_stage1'),
    t('landing.how_visual_stage2'),
    t('landing.how_visual_stage3'),
  ];

  const uploadFiles = [
    { type: t('landing.how_doc_invoice'), file: 'INV-2026-0142.pdf', ext: 'PDF' },
    { type: t('landing.how_doc_packing_list'), file: 'PL-2026-0142.pdf', ext: 'PDF' },
    { type: t('landing.how_doc_lc'), file: 'LC-DAC-88412.pdf', ext: 'PDF' },
    { type: t('landing.how_doc_bl'), file: 'BL-CGP-40918.jpg', ext: 'JPG' },
    { type: t('landing.how_doc_ud'), file: 'UD-BGMEA-2219.pdf', ext: 'PDF' },
  ];

  const draftFields = [
    {
      label: t('landing.demo_field_seller'),
      value: 'স্যাম্পল গার্মেন্টস লিমিটেড',
      isBengali: true,
      isMono: false,
    },
    {
      label: t('landing.demo_field_amount'),
      value: 'USD 52,000.00',
      isBengali: false,
      isMono: true,
    },
    {
      label: t('landing.how_field_qty'),
      value: '6,000 PCS',
      isBengali: false,
      isMono: true,
    },
    {
      label: t('landing.how_field_lc_no'),
      value: 'LC-DAC-88412',
      isBengali: false,
      isMono: true,
    },
  ];

  return (
    <div className="border border-line-strong rounded-[20px] bg-surface-1 overflow-hidden landing-card-shadow">
      {/* Stage chrome header */}
      <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-line bg-app">
        <div className="flex items-center gap-3 min-w-0">
          <span
            className="flex-none w-8 h-8 rounded-[8px] bg-[#10261D] border border-[#2C5A45] inline-flex items-center justify-center"
            aria-hidden="true"
          >
            <FileText className="w-4 h-4 text-brand" strokeWidth={2} />
          </span>
          <div className="flex flex-col min-w-0">
            <span className="font-grotesk font-bold text-sm tracking-[-0.2px] text-ink-1 truncate">
              SAMPLE-SHIP-002
            </span>
            <span className={`font-mono text-[11px] text-ink-3 truncate ${bn}`}>
              {stageLabels[activeStep]}
            </span>
          </div>
        </div>

        <span className="font-mono tabular-nums text-xs text-ink-3 shrink-0">
          0{activeStep + 1} / 03
        </span>
      </div>

      {/* Cross-fading visual body */}
      <div className="p-6 min-h-[416px] flex flex-col justify-center">
        <AnimatePresence mode="wait" initial={false}>
          {activeStep === 0 && (
            <motion.div
              key="how-step-upload"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.34, ease: EASE_IN_OUT }}
              className="flex flex-col gap-4"
            >
              <div className="rounded-2xl border border-dashed border-line-strong bg-canvas p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2 pb-1">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-brand-soft border border-[#2C5A45] inline-flex items-center justify-center shrink-0">
                      <Upload className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
                    </span>
                    <span className={`text-[13px] font-medium text-ink-1 truncate ${bn}`}>
                      {t('landing.how_drop_zone_label')}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums text-xs text-brand shrink-0">
                    5 / 5
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  {uploadFiles.map((item, idx) => (
                    <motion.div
                      key={item.file}
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.36,
                        delay: idx * GRID_STAGGER_SEC,
                        ease: EASE_OUT,
                      }}
                      className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-1 px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2 h-2 rounded-full bg-brand shrink-0"
                          aria-hidden="true"
                        />
                        <span className={`text-sm font-medium text-ink-1 shrink-0 ${bn}`}>
                          {item.type}
                        </span>
                        <span className="font-mono text-xs text-ink-3 truncate">
                          {item.file}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-canvas border border-line text-ink-3 shrink-0">
                        {item.ext}
                      </span>
                    </motion.div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {activeStep === 1 && (
            <motion.div
              key="how-step-draft"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.34, ease: EASE_IN_OUT }}
              className="flex flex-col gap-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`font-mono text-xs text-ink-3 tracking-[1px] uppercase ${bn}`}>
                  {t('landing.demo_col_reads')}
                </span>
                <span
                  className={`font-mono text-[11px] tracking-[1px] uppercase px-2.5 py-1 rounded-md border border-[#5A4A22] bg-[#1E1A10] text-warn ${bn}`}
                >
                  {t('landing.how_draft_badge')}
                </span>
              </div>

              <div className="flex flex-col gap-2.5">
                {draftFields.map((field, idx) => (
                  <motion.div
                    key={field.label}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.36,
                      delay: idx * GRID_STAGGER_SEC,
                      ease: EASE_OUT,
                    }}
                    className="flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas px-4 py-3"
                  >
                    <span className={`text-xs text-ink-3 shrink-0 ${bn}`}>{field.label}</span>
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        lang={field.isBengali ? 'bn' : undefined}
                        className={`rounded-md border border-[#2C5A45] bg-brand-soft px-2.5 py-0.5 text-ink-1 truncate ${
                          field.isBengali
                            ? 'font-bengali leading-relaxed text-sm'
                            : 'font-mono tabular-nums text-[13px]'
                        }`}
                      >
                        {field.value}
                      </span>
                      <span
                        className={`font-mono text-[10px] tracking-[0.8px] uppercase px-1.5 py-0.5 rounded border border-[#5A4A22] bg-[#1E1A10] text-warn shrink-0 ${bn}`}
                      >
                        {t('landing.how_draft_badge')}
                      </span>
                    </div>
                  </motion.div>
                ))}
              </div>

              <p className={`text-xs text-ink-3 pt-1 ${bn}`}>{t('landing.how_draft_note')}</p>
            </motion.div>
          )}

          {activeStep === 2 && (
            <motion.div
              key="how-step-rules"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.34, ease: EASE_IN_OUT }}
              className="flex flex-col gap-3.5"
            >
              <div className="flex items-center justify-between gap-3">
                <span className={`font-mono text-xs text-ink-3 tracking-[1px] uppercase ${bn}`}>
                  {t('landing.demo_col_rules')}
                </span>
                <button
                  type="button"
                  onClick={onToggleR13}
                  className={`landing-btn landing-btn-ghost inline-flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-full border bg-canvas cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${bn} ${
                    r13Resolved
                      ? 'text-brand border-[#2C5A45]'
                      : 'text-err border-[#5A2A24]'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${r13Resolved ? 'bg-brand' : 'bg-err'}`}
                    aria-hidden="true"
                  />
                  <span>
                    {r13Resolved
                      ? t('landing.how_status_resolved')
                      : t('landing.how_status_flagged')}
                  </span>
                </button>
              </div>

              <div className="flex flex-col gap-2.5">
                {/* R01 Pass */}
                <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas px-4 py-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-surface-1 text-brand shrink-0">
                      R01
                    </span>
                    <span className={`text-sm text-ink-1 truncate ${bn}`}>
                      {t('landing.how_rule_r01')}
                    </span>
                  </div>
                  <span className={`font-mono text-xs text-brand shrink-0 ${bn}`}>
                    {t('landing.how_rule_pass')}
                  </span>
                </div>

                {/* R07 Pass */}
                <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas px-4 py-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-surface-1 text-brand shrink-0">
                      R07
                    </span>
                    <span className={`text-sm text-ink-1 truncate ${bn}`}>
                      {t('landing.how_rule_r07')}
                    </span>
                  </div>
                  <span className={`font-mono text-xs text-brand shrink-0 ${bn}`}>
                    {t('landing.how_rule_pass')}
                  </span>
                </div>

                {/* R13 Flagged -> Resolved */}
                <motion.div
                  layout="position"
                  transition={{ duration: 0.34, ease: EASE_IN_OUT }}
                  className={`rounded-xl border p-4 flex flex-col gap-2.5 transition-colors duration-300 ${
                    r13Resolved
                      ? 'border-[#2C5A45] bg-brand-soft'
                      : 'border-[#5A2A24] bg-[#1E1412]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`font-mono text-xs px-1.5 py-0.5 rounded bg-canvas shrink-0 ${
                          r13Resolved ? 'text-brand' : 'text-err'
                        }`}
                      >
                        R13
                      </span>
                      <span className={`text-sm font-semibold text-ink-1 truncate ${bn}`}>
                        {t('landing.demo_r13_title')}
                      </span>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 font-mono text-xs shrink-0 ${bn} ${
                        r13Resolved ? 'text-brand' : 'text-err'
                      }`}
                    >
                      {r13Resolved && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                      <span>
                        {r13Resolved
                          ? t('landing.how_rule_resolved')
                          : t('landing.how_rule_flagged')}
                      </span>
                    </span>
                  </div>

                  <AnimatePresence mode="wait" initial={false}>
                    {r13Resolved ? (
                      <motion.div
                        key="r13-resolved"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.24, ease: EASE_OUT }}
                        className="font-mono tabular-nums text-[13px] text-sage"
                      >
                        {t('landing.how_r13_resolved_detail')}
                      </motion.div>
                    ) : (
                      <motion.div
                        key="r13-flagged"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.24, ease: EASE_OUT }}
                        className="font-mono tabular-nums flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ink-2"
                      >
                        <span>{t('landing.demo_r13_a')}</span>
                        <span className="text-err">{t('landing.demo_r13_b')}</span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function DesktopHowScrollStory({ steps }: { steps: HowStepItem[] }) {
  const { locale } = useLanguage();
  const bn = locale === 'bn' ? 'font-bengali leading-relaxed' : '';
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [activeStep, setActiveStep] = useState(0);
  const [r13Resolved, setR13Resolved] = useState(false);

  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ['start 96px', 'end end'],
  });
  const scaleY = useTransform(scrollYProgress, [0, 1], [0.06, 1]);

  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    const nextStep = v < 0.34 ? 0 : v < 0.67 ? 1 : 2;
    setActiveStep((prev) => (prev === nextStep ? prev : nextStep));
    const nextResolved = v >= 0.82;
    setR13Resolved((prev) => (prev === nextResolved ? prev : nextResolved));
  });

  const handleSelectStep = (idx: number) => {
    setActiveStep(idx);
    if (idx < 2) setR13Resolved(false);
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const trackTop = window.scrollY + rect.top - 96;
    const scrollable = Math.max(1, el.offsetHeight - window.innerHeight + 96);
    const ratios = [0.04, 0.5, 0.74];
    window.scrollTo({
      top: trackTop + scrollable * ratios[idx],
      behavior: 'smooth',
    });
  };

  return (
    <div ref={trackRef} className="hidden lg:block relative h-[250vh]">
      <div className="sticky top-0 flex min-h-screen flex-col justify-center pt-16 pb-6">
        <div className="grid grid-cols-12 gap-12 items-center">
          {/* Left: Vertical progress line + steps 01–03 */}
          <div className="col-span-5 relative pl-8">
            <div
              aria-hidden="true"
              className="absolute left-[7px] top-4 bottom-4 w-[2px] bg-line rounded-full overflow-hidden"
            >
              <motion.div
                style={{ scaleY }}
                className="w-full h-full bg-brand origin-top"
              />
            </div>

            <ol className="flex flex-col gap-8">
              {steps.map((step, idx) => {
                const isActive = activeStep === idx;
                return (
                  <li key={step.num} className="relative">
                    <span
                      aria-hidden="true"
                      className={`absolute -left-8 top-2 w-4 h-4 rounded-full border-2 transition-colors duration-200 ${
                        isActive
                          ? 'bg-brand border-brand'
                          : 'bg-canvas border-line-strong'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => handleSelectStep(idx)}
                      aria-current={isActive ? 'step' : undefined}
                      className={`landing-btn text-left w-full flex flex-col gap-1.5 rounded-xl p-2 -m-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
                        isActive ? 'text-ink-1' : 'text-ink-3 landing-btn-ghost'
                      }`}
                    >
                      <span
                        className={`font-mono tabular-nums text-xs tracking-[1.5px] transition-colors duration-200 ${
                          isActive ? 'text-brand' : 'text-ink-3'
                        }`}
                      >
                        {step.num}
                      </span>
                      <span
                        className={`text-[22px] font-semibold leading-snug transition-colors duration-200 ${bn}`}
                      >
                        {step.title}
                      </span>
                      <span
                        className={`text-[15px] leading-[1.6] transition-colors duration-200 ${bn}`}
                      >
                        {step.body}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>

          {/* Right: Sticky cross-fading stage visual */}
          <div className="col-span-7 min-w-0">
            <StepVisualStage
              activeStep={activeStep}
              r13Resolved={r13Resolved}
              onToggleR13={() => setR13Resolved((r) => !r)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function StackedHowCards({
  steps,
  className,
}: {
  steps: HowStepItem[];
  className?: string;
}) {
  const { locale } = useLanguage();
  const bn = locale === 'bn' ? 'font-bengali leading-relaxed' : '';

  return (
    <RevealSection
      as="div"
      staggerSec={GRID_STAGGER_SEC}
      className={`grid grid-cols-1 md:grid-cols-3 gap-5 ${className ?? ''}`.trim()}
    >
      {steps.map((step, idx) => (
        <RevealItem
          key={step.num}
          index={idx}
          className="border border-line rounded-2xl p-7 flex flex-col gap-3"
        >
          <div className="font-mono tabular-nums text-[40px] leading-none text-brand">
            {step.num}
          </div>
          <h3 className={`text-[20px] font-semibold text-ink-1 ${bn}`}>{step.title}</h3>
          <p className={`text-[15px] leading-[1.6] text-ink-2 ${bn}`}>{step.body}</p>
        </RevealItem>
      ))}
    </RevealSection>
  );
}

/**
 * #how section:
 * - >= 1024px (when motion is allowed): ~250vh scroll story with sticky left 01–03 rail + right cross-fading visual.
 * - < 1024px and under prefers-reduced-motion: no pin, plain stacked cards with simple staggered reveals.
 */
export function HowScrollStory({ steps }: HowScrollStoryProps) {
  const { t, locale } = useLanguage();
  const bn = locale === 'bn' ? 'font-bengali leading-relaxed' : '';
  const prefersReduced = useHydratedReducedMotion();

  return (
    <section
      id="how"
      className="scroll-mt-[84px] max-w-[1200px] mx-auto px-5 sm:px-10 py-20 sm:py-24 border-t border-[#1A2A24]"
    >
      <div className="flex flex-col gap-3.5 mb-12 max-w-[880px]">
        <div className={`font-mono text-xs tracking-[2px] text-sage uppercase ${bn}`}>
          {t('landing.how_eyebrow')}
        </div>
        <h2
          className={`m-0 font-grotesk font-bold text-[32px] sm:text-[48px] leading-[1.1] tracking-[-1.5px] text-ink-1 text-balance ${bn}`}
        >
          {t('landing.how_h2_main')}{' '}
          <span className="font-serif-accent italic font-normal text-[1.12em] tracking-[-0.5px] text-brand whitespace-nowrap">
            {t('landing.how_h2_muted')}
          </span>
        </h2>
      </div>

      {prefersReduced ? (
        <StackedHowCards steps={steps} />
      ) : (
        <>
          <StackedHowCards steps={steps} className="lg:hidden" />
          <DesktopHowScrollStory steps={steps} />
        </>
      )}
    </section>
  );
}
