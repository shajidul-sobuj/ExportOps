'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView } from 'framer-motion';
import { FileText } from 'lucide-react';
import { useLanguage } from '@/components/domain/LanguageContext';
import { useHydratedReducedMotion } from '@/lib/hooks/use-hydrated-reduced-motion';
import {
  DEMO_QTY_AFTER,
  DEMO_QTY_BEFORE,
  DEMO_QTY_COUNT_MS,
  interpolateDemoQty,
  scheduleDemoAutoplayStep,
} from '@/lib/landing/demo-autoplay';
import { CALM_EASE } from '@/components/public/LandingMotion';

export default function LandingDemoCard() {
  const { t, locale } = useLanguage();
  const bn = locale === 'bn' ? 'font-bengali leading-relaxed' : '';
  const prefersReduced = useHydratedReducedMotion();

  const sectionRef = useRef<HTMLElement | null>(null);
  const inView = useInView(sectionRef, { amount: 0.25 });

  const [after, setAfter] = useState(false);
  const [cycle, setCycle] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [displayQty, setDisplayQty] = useState(DEMO_QTY_BEFORE);
  const displayQtyRef = useRef(DEMO_QTY_BEFORE);

  // Keep ref aligned so count animation always starts from the currently rendered value.
  displayQtyRef.current = displayQty;

  // Autoplay loop: active only when in view, reduced-motion is off, not hovered/focused,
  // and the visitor has not clicked a toggle yet.
  useEffect(() => {
    const handle = scheduleDemoAutoplayStep(
      after,
      { prefersReduced, inView, userPaused, hovered, focused },
      (nextAfter) => {
        setAfter(nextAfter);
        if (!nextAfter) {
          setCycle((c) => c + 1);
        }
      },
    );
    return () => handle.cancel();
  }, [after, prefersReduced, inView, userPaused, hovered, focused]);

  // Smoothly count Packing List quantity 5,940 <-> 6,000 (instant under reduced motion).
  useEffect(() => {
    const target = after ? DEMO_QTY_AFTER : DEMO_QTY_BEFORE;
    const startValue = displayQtyRef.current;

    if (prefersReduced || startValue === target) {
      setDisplayQty(target);
      return;
    }

    let rafId = 0;
    const duration = after ? DEMO_QTY_COUNT_MS : 380;
    const startTime = performance.now();

    const step = (now: number) => {
      const progress = (now - startTime) / duration;
      const nextValue = interpolateDemoQty(startValue, target, progress);
      setDisplayQty(nextValue);
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [after, prefersReduced]);

  const handleToggle = (nextAfter: boolean) => {
    setUserPaused(true);
    setAfter(nextAfter);
    if (!nextAfter) {
      setCycle((c) => c + 1);
    }
  };

  const handleBlurCapture = (e: React.FocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setFocused(false);
    }
  };

  const findings = after
    ? []
    : [
        {
          code: 'R13',
          title: t('landing.demo_r13_title'),
          a: t('landing.demo_r13_a'),
          b: t('landing.demo_r13_b'),
          toneClass: 'text-err',
          cardClass: 'border-[#5A2A24] bg-[#1E1412]',
        },
        {
          code: 'R03',
          title: t('landing.demo_r03_title'),
          a: t('landing.demo_r03_a'),
          b: t('landing.demo_r03_b'),
          toneClass: 'text-warn',
          cardClass: 'border-[#5A4A22] bg-[#1E1A10]',
        },
      ];

  const formattedQty = `${displayQty.toLocaleString('en-US')} PCS`;

  return (
    <section
      ref={sectionRef}
      id="demo"
      data-autoplay-active={
        !prefersReduced && inView && !userPaused && !hovered && !focused ? 'true' : 'false'
      }
      className="scroll-mt-[84px] max-w-[1200px] mx-auto px-5 sm:px-10 pb-20 sm:pb-24 landing-demo-rise"
    >
      <div
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocusCapture={() => setFocused(true)}
        onBlurCapture={handleBlurCapture}
        className="border border-line-strong rounded-[20px] bg-surface-1 overflow-hidden landing-card-shadow"
      >
        {/* Top bar */}
        <div className="flex flex-wrap gap-3 items-center justify-between px-5 py-3 border-b border-line bg-app">
          <div className="flex items-center gap-3.5 min-w-0">
            <span
              className="flex-none w-10 h-10 rounded-[10px] bg-[#10261D] border border-[#2C5A45] inline-flex items-center justify-center"
              aria-hidden="true"
            >
              <FileText className="w-[18px] h-[18px] text-brand" strokeWidth={2} />
            </span>
            <span className="flex flex-col gap-[3px] min-w-0">
              <span className="font-grotesk font-bold text-[17px] tracking-[-0.3px] text-ink-1 truncate">
                SAMPLE-SHIP-002
              </span>
              <span className={`text-[13px] text-ink-3 truncate ${locale === 'bn' ? 'font-bengali leading-relaxed' : ''}`}>
                {t('landing.demo_buyer')} · <span className="text-ink-2">Northwind Retail GmbH</span>
              </span>
            </span>
          </div>

          <div
            role="group"
            aria-label={t('landing.demo_toggle_aria')}
            className="flex gap-1 bg-canvas border border-line rounded-[10px] p-1"
          >
            <button
              type="button"
              onClick={() => handleToggle(false)}
              aria-pressed={!after}
              className={`min-h-[44px] px-4 rounded-[7px] text-[13px] font-medium transition-[color,background-color,box-shadow] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${bn} ${
                !after
                  ? 'bg-brand text-brand-fg shadow-[0_2px_10px_-3px_rgba(65,183,132,0.45)]'
                  : 'bg-transparent text-ink-2 hover:text-ink-1'
              }`}
            >
              {t('landing.demo_before')}
            </button>
            <button
              type="button"
              onClick={() => handleToggle(true)}
              aria-pressed={after}
              className={`min-h-[44px] px-4 rounded-[7px] text-[13px] font-medium transition-[color,background-color,box-shadow] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${bn} ${
                after
                  ? 'bg-brand text-brand-fg shadow-[0_2px_10px_-3px_rgba(65,183,132,0.45)]'
                  : 'bg-transparent text-ink-2 hover:text-ink-1'
              }`}
            >
              {t('landing.demo_after')}
            </button>
          </div>
        </div>

        {/* Two-column body */}
        <div className="grid grid-cols-1 lg:grid-cols-2">
          {/* Left: AI reads */}
          <div className="p-6 sm:p-7 border-b lg:border-b-0 lg:border-r border-line flex flex-col gap-3.5 min-w-0">
            <div className={`font-mono text-xs text-ink-3 tracking-[1px] uppercase ${bn}`}>
              {t('landing.demo_col_reads')}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-canvas border border-line rounded-xl p-3.5">
                <div className={`text-xs text-ink-3 ${bn}`}>{t('landing.demo_field_seller')}</div>
                <div
                  lang="bn"
                  className="font-bengali leading-relaxed text-[15px] text-ink-1 mt-1"
                >
                  স্যাম্পল গার্মেন্টস লিমিটেড
                </div>
              </div>

              <div className="bg-canvas border border-line rounded-xl p-3.5">
                <div className={`text-xs text-ink-3 ${bn}`}>{t('landing.demo_field_amount')}</div>
                <div className="font-mono tabular-nums text-[15px] text-ink-1 mt-1.5">
                  USD 52,000.00
                </div>
              </div>

              <div
                className={`bg-canvas border rounded-xl p-3.5 transition-colors duration-200 ${
                  after ? 'border-line' : 'border-[#5A2A24]'
                }`}
              >
                <div className={`text-xs text-ink-3 ${bn}`}>{t('landing.demo_field_qty_inv')}</div>
                <div className="font-mono tabular-nums text-[15px] text-ink-1 mt-1.5">
                  6,000 PCS
                </div>
              </div>

              <div
                className={`bg-canvas border rounded-xl p-3.5 transition-colors duration-200 ${
                  after ? 'border-line' : 'border-[#5A2A24]'
                }`}
              >
                <div className={`text-xs text-ink-3 ${bn}`}>{t('landing.demo_field_qty_pl')}</div>
                <div
                  className={`font-mono tabular-nums text-[15px] mt-1.5 transition-colors duration-200 ${
                    after ? 'text-ink-1' : 'text-err'
                  }`}
                >
                  {formattedQty}
                </div>
              </div>
            </div>

            <p className={`text-[13px] text-ink-3 ${bn}`}>{t('landing.demo_caption')}</p>
          </div>

          {/* Right: Rules judge */}
          <div className="p-6 sm:p-7 flex flex-col gap-3.5 min-w-0">
            <div className="flex flex-wrap justify-between items-center gap-3">
              <div className={`font-mono text-xs text-ink-3 tracking-[1px] uppercase ${bn}`}>
                {t('landing.demo_col_rules')}
              </div>
              <div
                key={`pill-${after ? 'ready' : `issues-${cycle}`}`}
                aria-live="polite"
                aria-atomic="true"
                style={!after && cycle === 0 ? { animationDelay: '0.85s' } : undefined}
                className={`inline-flex items-center gap-2 text-[13px] font-semibold px-3 py-1.5 rounded-full border bg-canvas transition-colors duration-200 ${
                  !after ? 'landing-pill-pulse' : ''
                } ${bn} ${
                  after ? 'text-brand border-[#2C5A45]' : 'text-err border-[#5A2A24]'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full transition-colors duration-200 ${
                    after ? 'bg-brand' : 'bg-err'
                  }`}
                  aria-hidden="true"
                />
                <span>
                  {after ? t('landing.demo_status_ready') : t('landing.demo_status_issues')}
                </span>
              </div>
            </div>

            <div className="relative flex flex-col gap-3.5 min-h-[208px]">
              <AnimatePresence initial={false} mode="popLayout">
                {findings.map((f, idx) => (
                  <motion.div
                    key={f.code}
                    initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={
                      prefersReduced
                        ? { opacity: 0, transition: { duration: 0 } }
                        : {
                            opacity: 0,
                            y: -8,
                            scale: 0.985,
                            transition: { duration: 0.24, ease: CALM_EASE },
                          }
                    }
                    transition={
                      prefersReduced
                        ? { duration: 0 }
                        : { duration: 0.38, delay: 0.06 + idx * 0.16, ease: CALM_EASE }
                    }
                    style={
                      cycle === 0
                        ? { animationDelay: `${0.54 + idx * 0.16}s` }
                        : undefined
                    }
                    className={`border rounded-xl p-4 flex flex-col gap-2.5 ${
                      cycle === 0 ? 'landing-finding-in' : ''
                    } ${f.cardClass}`}
                  >
                    <div className="flex gap-2.5 items-center">
                      <span
                        className={`font-mono text-xs px-[7px] py-[3px] rounded-[6px] bg-canvas shrink-0 ${f.toneClass}`}
                      >
                        {f.code}
                      </span>
                      <span className={`text-[15px] font-semibold text-ink-1 ${bn}`}>
                        {f.title}
                      </span>
                    </div>
                    <div className="font-mono tabular-nums flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-ink-2">
                      <span>{f.a}</span>
                      <span className={f.toneClass}>{f.b}</span>
                    </div>
                  </motion.div>
                ))}

                {after && (
                  <motion.div
                    key="all-pass-banner"
                    initial={prefersReduced ? false : { opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={
                      prefersReduced
                        ? { opacity: 0, transition: { duration: 0 } }
                        : {
                            opacity: 0,
                            y: -8,
                            transition: { duration: 0.22, ease: CALM_EASE },
                          }
                    }
                    transition={
                      prefersReduced
                        ? { duration: 0 }
                        : { duration: 0.38, delay: 0.14, ease: CALM_EASE }
                    }
                    className={`border border-[#2C5A45] bg-brand-soft rounded-xl p-4 text-[15px] text-sage flex items-center gap-3 ${bn}`}
                  >
                    <span className="flex-none w-7 h-7 rounded-full bg-brand inline-flex items-center justify-center">
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#06110D"
                        strokeWidth="3"
                        aria-hidden="true"
                      >
                        <path d="M5 12l4 4 10-10" />
                      </svg>
                    </span>
                    <span>{t('landing.demo_all_pass')}</span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
