'use client';

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { useHydratedReducedMotion } from '@/lib/hooks/use-hydrated-reduced-motion';

/** Stripe/Linear-style calm deceleration curve — zero overshoot, zero bounce. */
export const CALM_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
export const STAGGER_STEP_SEC = 0.07;

type RevealState = 'ssr' | 'armed' | 'visible';

interface RevealContextValue {
  state: RevealState;
  prefersReduced: boolean;
  sectionRef: React.RefObject<HTMLElement | null>;
}

const fallbackSectionRef: React.RefObject<HTMLElement | null> = { current: null };

const RevealContext = createContext<RevealContextValue>({
  state: 'ssr',
  prefersReduced: false,
  sectionRef: fallbackSectionRef,
});

/**
 * Shared SSR-safe viewport reveal hook.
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
  children: React.ReactNode;
}

/**
 * Section wrapper that coordinates a one-shot 24px fade+rise viewport reveal for its children
 * without ever hiding SSR or no-JS content.
 */
export function RevealSection({
  id,
  'aria-label': ariaLabel,
  className,
  as = 'section',
  children,
}: RevealSectionProps) {
  const ref = useRef<HTMLElement | null>(null);
  const { state, prefersReduced } = useSafeViewportReveal(ref);

  const Tag = as;

  return (
    <RevealContext.Provider value={{ state, prefersReduced, sectionRef: ref }}>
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
 * Staggered child inside a RevealSection. Staggers by 70ms per index, animates transform + opacity only.
 * Renders fully visible on SSR (`initial={false}`).
 */
export function RevealItem({
  index = 0,
  distance = 24,
  className,
  children,
}: RevealItemProps) {
  const { state, prefersReduced } = useContext(RevealContext);

  const isArmed = state === 'armed' && !prefersReduced;
  const delay = state === 'visible' && !prefersReduced ? index * STAGGER_STEP_SEC : 0;

  return (
    <motion.div
      initial={false}
      animate={isArmed ? { opacity: 0, y: distance } : { opacity: 1, y: 0 }}
      transition={
        isArmed || prefersReduced
          ? { duration: 0 }
          : { duration: 0.56, delay, ease: CALM_EASE }
      }
      className={className}
    >
      {children}
    </motion.div>
  );
}

export interface HeroGlowParallaxProps {
  targetRef: React.RefObject<HTMLElement | null>;
}

/**
 * Subtle institutional radial brand glow behind the hero with slow GPU-composited vertical parallax.
 * Static under prefers-reduced-motion.
 */
export function HeroGlowParallax({ targetRef }: HeroGlowParallaxProps) {
  const prefersReduced = useHydratedReducedMotion();
  const { scrollYProgress } = useScroll({
    target: targetRef,
    offset: ['start start', 'end start'],
  });
  const y = useTransform(scrollYProgress, [0, 1], [0, 64]);

  return (
    <motion.div
      aria-hidden="true"
      style={prefersReduced ? undefined : { y }}
      className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[min(1120px,130vw)] h-[520px] z-0 landing-hero-glow"
    />
  );
}

/**
 * Horizontal hairline connector between steps 01 -> 02 -> 03 that draws with scroll progress.
 * Fully drawn and static in SSR and under prefers-reduced-motion.
 */
export function HowStepConnector() {
  const { sectionRef, prefersReduced } = useContext(RevealContext);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start 84%', 'center 48%'],
  });
  const scaleX = useTransform(scrollYProgress, [0, 1], [0, 1]);

  return (
    <div
      aria-hidden="true"
      className="hidden md:block relative mb-6 px-[16.666%]"
    >
      <div className="relative h-px w-full bg-line">
        <motion.div
          style={prefersReduced || !hydrated ? undefined : { scaleX }}
          className="absolute inset-0 bg-brand origin-left"
        />
        <span className="absolute left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-brand ring-4 ring-canvas" />
        <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-brand ring-4 ring-canvas" />
        <span className="absolute right-0 top-1/2 translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-brand ring-4 ring-canvas" />
      </div>
    </div>
  );
}

export interface StepNumberTickProps {
  target: number;
  index: number;
}

/**
 * Step number (01, 02, 03) that renders its final value on SSR and ticks briefly in on reveal.
 */
export function StepNumberTick({ target, index }: StepNumberTickProps) {
  const { state, prefersReduced } = useContext(RevealContext);
  const [display, setDisplay] = useState(target);
  const prevStateRef = useRef<RevealState>('ssr');

  useEffect(() => {
    const prev = prevStateRef.current;
    prevStateRef.current = state;

    if (prefersReduced || state !== 'visible' || prev !== 'armed') {
      setDisplay(target);
      return;
    }

    const startDelay = index * 110;
    const stepMs = 110;
    const timers: ReturnType<typeof setTimeout>[] = [];

    setDisplay(0);
    for (let step = 1; step <= target; step++) {
      timers.push(
        setTimeout(() => {
          setDisplay(step);
        }, startDelay + step * stepMs),
      );
    }

    return () => {
      timers.forEach(clearTimeout);
    };
  }, [state, prefersReduced, target, index]);

  const formatted = String(display).padStart(2, '0');

  return (
    <div className="font-mono tabular-nums text-[40px] leading-none text-brand">
      {formatted}
    </div>
  );
}

export interface BanglaScanValueProps {
  index: number;
  children: React.ReactNode;
  className?: string;
  lang?: string;
}

/**
 * Wraps a Bengali extracted value and triggers a single brief OCR-style scan highlight sweep
 * when the parent Bangla section enters the viewport (once). Static under reduced motion.
 */
export function BanglaScanValue({
  index,
  children,
  className,
  lang,
}: BanglaScanValueProps) {
  const { state, prefersReduced } = useContext(RevealContext);
  const [sweepActive, setSweepActive] = useState(false);
  const hasSweptRef = useRef(false);
  const prevStateRef = useRef<RevealState>('ssr');

  useEffect(() => {
    const prev = prevStateRef.current;
    prevStateRef.current = state;

    if (prefersReduced || hasSweptRef.current) return;
    if (state === 'visible' && prev === 'armed') {
      hasSweptRef.current = true;
      setSweepActive(true);
    }
  }, [state, prefersReduced]);

  return (
    <span
      lang={lang}
      className={`relative inline-block overflow-hidden rounded-[4px] px-1 -mx-1 py-0.5 -my-0.5 ${className ?? ''}`}
    >
      <span className="relative z-10">{children}</span>
      {sweepActive && !prefersReduced && (
        <motion.span
          aria-hidden="true"
          initial={{ x: '-110%', opacity: 0 }}
          animate={{ x: ['-110%', '115%'], opacity: [0, 1, 1, 0] }}
          transition={{
            duration: 0.72,
            delay: 0.22 + index * 0.18,
            ease: CALM_EASE,
            times: [0, 0.2, 0.8, 1],
          }}
          className="pointer-events-none absolute inset-0 z-20 landing-ocr-sweep"
        />
      )}
    </span>
  );
}

export interface WordmarkRevealProps {
  className?: string;
  children: React.ReactNode;
}

/**
 * Footer EXPORTOPS wordmark that slides up slightly on viewport enter (once).
 * Fully visible on SSR and static under prefers-reduced-motion.
 */
export function WordmarkReveal({ className, children }: WordmarkRevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const { state, prefersReduced } = useSafeViewportReveal(ref);
  const isArmed = state === 'armed' && !prefersReduced;

  return (
    <div ref={ref} aria-hidden="true" className="overflow-hidden">
      <motion.div
        initial={false}
        animate={isArmed ? { opacity: 0.3, y: 28 } : { opacity: 1, y: 0 }}
        transition={
          isArmed || prefersReduced
            ? { duration: 0 }
            : { duration: 0.72, ease: CALM_EASE }
        }
        className={className}
      >
        {children}
      </motion.div>
    </div>
  );
}
