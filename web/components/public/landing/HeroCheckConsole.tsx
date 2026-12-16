'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useHydratedReducedMotion } from '@/lib/hooks/use-hydrated-reduced-motion';
import {
  AlertTriangle,
  CheckCircle2,
  FileDown,
  FileText,
  Pause,
  Play,
  ScanLine,
  Ship,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  HERO_DOCS,
  HERO_PHASES,
  HERO_RULES,
  HERO_TIMELINE,
  heroFrame,
  heroPhaseIndex,
} from '@/lib/landing/hero-timeline';

const STEP_MS = 620;

/**
 * Looping product preview for the landing hero: five export documents are read, rule checks
 * stream in, one quantity mismatch is flagged and fixed, and the Bank Pack becomes ready.
 * The server render (and reduced motion) shows the finished state, so nothing is hidden
 * without JavaScript. The loop pauses while the console is off-screen or the tab is hidden.
 */
export default function HeroCheckConsole() {
  const reduceMotion = useHydratedReducedMotion();
  const [step, setStep] = useState<number>(HERO_TIMELINE.end);
  const [visible, setVisible] = useState(false);
  const [paused, setPaused] = useState(false);
  const pausedBy = useRef<'jump' | 'button' | null>(null);
  const started = useRef(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      threshold: 0.2,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (reduceMotion) setStep(HERO_TIMELINE.end);
  }, [reduceMotion]);

  useEffect(() => {
    if (reduceMotion || !visible || paused) return;
    if (!started.current) {
      started.current = true;
      setStep((s) => (s >= HERO_TIMELINE.end ? 0 : s));
    }
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setStep((s) => (s >= HERO_TIMELINE.loop ? 0 : s + 1));
    }, STEP_MS);
    return () => window.clearInterval(id);
  }, [reduceMotion, visible, paused]);

  const frame = heroFrame(step);
  const activePhase = heroPhaseIndex(step);

  const jumpTo = (target: number) => {
    setStep(target);
    if (!paused) pausedBy.current = 'jump';
    setPaused(true);
  };
  const togglePause = () => {
    if (paused) {
      pausedBy.current = null;
      setPaused(false);
    } else {
      pausedBy.current = 'button';
      setPaused(true);
    }
  };
  const resumeAfterJump = () => {
    if (paused && pausedBy.current === 'jump') {
      pausedBy.current = null;
      setPaused(false);
    }
  };

  return (
    <div
      ref={ref}
      onMouseLeave={resumeAfterJump}
      className="relative rounded-2xl border border-line-strong bg-surface-1 shadow-xl overflow-hidden text-left"
    >
      <div
        role="img"
        aria-label="Animated preview: ExportOps reads five export documents, runs the rule checks, flags a quantity mismatch between invoice and packing list, and marks the Bank Pack ready once it is fixed."
      >
      {/* Workspace header */}
      <div aria-hidden="true" className="flex items-center justify-between gap-3 border-b border-line bg-surface-2 px-4 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#165144] text-white dark:bg-[#41B784] dark:text-[#0B1612]">
            <Ship className="h-3 w-3" />
          </span>
          <span className="truncate font-mono text-[11px] font-semibold tabular-nums text-ink-1">
            SHIP-2026-0412
          </span>
          <span className="h-3 w-px shrink-0 bg-line-strong" />
          <span className="truncate font-mono text-[11px] tabular-nums text-ink-3">LC-2026-0457</span>
        </div>
        <StatusChip phase={frame.phase} />
      </div>

      <div aria-hidden="true" className="grid grid-cols-1 sm:grid-cols-12">
        {/* Documents */}
        <div className="sm:col-span-5 border-b sm:border-b-0 sm:border-r border-line p-4 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-3">
            <span>Documents</span>
            <span className="font-mono tabular-nums normal-case tracking-normal">
              {frame.docsDone}/{HERO_DOCS.length}
            </span>
          </div>
          <ul className="space-y-1.5">
            {HERO_DOCS.map((doc, i) => {
              const state = frame.docState[i];
              return (
                <li
                  key={doc.code}
                  className={cn(
                    'relative overflow-hidden flex items-center gap-2.5 rounded-lg border px-2.5 py-2 transition-colors duration-300',
                    state === 'reading'
                      ? 'border-brand/50 bg-brand-soft/30'
                      : 'border-line bg-surface-2/60',
                  )}
                >
                  <span
                    className={cn(
                      'flex h-7 w-7 shrink-0 items-center justify-center rounded-md font-mono text-[10px] font-bold',
                      state === 'queued'
                        ? 'bg-surface-1 text-ink-3 border border-line'
                        : 'bg-[#165144] text-white dark:bg-[#41B784] dark:text-[#0B1612]',
                    )}
                  >
                    {doc.code}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium text-ink-1">{doc.name}</span>
                    <span className="block text-[11px] text-ink-3 tabular-nums">
                      {state === 'done'
                        ? `${doc.fields} fields`
                        : state === 'reading'
                          ? 'Reading…'
                          : 'Queued'}
                    </span>
                  </span>
                  {state === 'done' ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-ok" />
                  ) : state === 'reading' ? (
                    <ScanLine className="h-4 w-4 shrink-0 text-brand" />
                  ) : (
                    <FileText className="h-4 w-4 shrink-0 text-ink-3" />
                  )}
                  {state === 'reading' && (
                    <span className="pointer-events-none absolute inset-x-0 top-0 h-1/4 bg-brand/10 animate-scan-sweep" />
                  )}
                </li>
              );
            })}
          </ul>
          <div className="flex min-h-7 flex-wrap items-center gap-x-2 gap-y-1 pt-1">
            <span className="text-[11px] text-ink-3">Applicant</span>
            {frame.docState[0] !== 'queued' ? (
              <>
                <span
                  lang="bn"
                  className="rounded-md border border-line bg-surface-1 px-2 py-0.5 font-bengali text-xs leading-relaxed text-ink-1"
                >
                  মেসার্স রহমান অ্যাপারেলস
                </span>
                <span className="text-[11px] text-ink-3">as printed</span>
              </>
            ) : (
              <span className="h-6 w-40 rounded-md bg-line" />
            )}
          </div>
        </div>

        {/* Rule feed */}
        <div className="sm:col-span-7 p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-3">
            <span>Rule checks</span>
            <span className="font-mono tabular-nums normal-case tracking-normal">
              {frame.rulesShown} of 28 shown
            </span>
          </div>
          <ul className="min-h-[244px] space-y-1.5">
            <AnimatePresence initial={false}>
              {HERO_RULES.slice(0, frame.rulesShown).map((rule) => {
                const failing = rule.fails && !frame.fixed;
                const resolved = rule.fails && frame.fixed;
                return (
                  <motion.li
                    key={rule.id}
                    layout={!reduceMotion}
                    initial={reduceMotion ? false : { opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                    className={cn(
                      'rounded-lg border px-2.5 py-1.5 transition-colors duration-300',
                      failing ? 'border-err-solid/40 bg-err-solid/10' : 'border-line bg-surface-2/60',
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-8 shrink-0 font-mono text-[11px] font-semibold text-brand">
                        {rule.id}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-xs text-ink-1">{rule.title}</span>
                      {failing ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-err-solid/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-err">
                          <AlertTriangle className="h-3 w-3" /> Error
                        </span>
                      ) : resolved ? (
                        <span className="rounded-full bg-ok-solid/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-ok">
                          Fixed
                        </span>
                      ) : (
                        <span className="rounded-full bg-surface-1 border border-line px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-ink-2">
                          Pass
                        </span>
                      )}
                    </div>
                    {rule.fails && (
                      <div className="mt-1 pl-[42px] text-[11px] text-ink-2 tabular-nums">
                        {frame.fixed ? (
                          <span>Invoice corrected to 12,040 pcs · matches packing list</span>
                        ) : (
                          <span>
                            Invoice <span className="font-mono font-semibold text-err">12,400</span> pcs ·
                            packing list <span className="font-mono font-semibold">12,040</span> pcs
                          </span>
                        )}
                      </div>
                    )}
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>

          {/* LC headroom and Bank Pack */}
          <div className="mt-auto rounded-xl border border-line bg-surface-2/60 p-3 space-y-2">
            <div className="flex items-center justify-between text-[11px] text-ink-2">
              <span>LC utilisation</span>
              <span className="font-mono tabular-nums text-ink-1">
                {frame.lcUsed.toLocaleString('en-US')} / 126,000 USD
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-line overflow-hidden">
              <div
                className="h-full rounded-full bg-[#165144] dark:bg-[#41B784] transition-[width] duration-700 ease-out"
                style={{ width: `${(frame.lcUsed / 126000) * 100}%` }}
              />
            </div>
            <div
              className={cn(
                'flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors duration-500',
                frame.packReady
                  ? 'bg-[#165144] text-white dark:bg-[#41B784] dark:text-[#0B1612]'
                  : 'bg-surface-1 border border-line text-ink-3',
              )}
            >
              <span className="inline-flex items-center gap-1.5">
                <FileDown className="h-3.5 w-3.5" />
                Bank Pack · A4 PDF
              </span>
              <span className="font-mono text-[11px]">{frame.packReady ? 'Ready' : 'Waiting'}</span>
            </div>
          </div>
        </div>
      </div>
      </div>

      {/* Phase controls */}
      <div className="flex items-center gap-2 border-t border-line bg-surface-2 px-3 py-2">
        <div role="group" aria-label="Jump to a step of the preview" className="flex min-w-0 flex-1 gap-1">
          {HERO_PHASES.map((p, i) => {
            const active = i === activePhase;
            return (
              <button
                key={p.key}
                type="button"
                aria-pressed={active}
                onClick={() => jumpTo(p.step)}
                className={cn(
                  'inline-flex h-7 min-w-0 flex-1 items-center justify-center gap-1 rounded-md px-1.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165144] dark:focus-visible:ring-[#41B784]',
                  active
                    ? 'border border-line-strong bg-surface-1 text-ink-1 shadow-sm'
                    : 'border border-transparent text-ink-3 hover:text-ink-1',
                )}
              >
                <span className="hidden tabular-nums sm:inline">{i + 1}.</span>
                <span className="truncate">{p.label}</span>
              </button>
            );
          })}
        </div>
        {!reduceMotion && (
          <button
            type="button"
            onClick={togglePause}
            aria-label={paused ? 'Play preview' : 'Pause preview'}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-ink-3 transition-colors hover:text-ink-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165144] dark:focus-visible:ring-[#41B784]"
          >
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
          </button>
        )}
      </div>
    </div>
  );
}

function StatusChip({ phase }: { phase: ReturnType<typeof heroFrame>['phase'] }) {
  const map = {
    reading: { label: 'Reading documents', cls: 'text-ink-2 border-line bg-surface-1' },
    checking: { label: 'Checking rules', cls: 'text-ink-2 border-line bg-surface-1' },
    error: { label: '1 error to fix', cls: 'text-err border-err-solid/40 bg-err-solid/10' },
    ready: { label: 'Ready for bank', cls: 'text-ok border-ok-solid/40 bg-ok-solid/10' },
  } as const;
  const m = map[phase];
  return (
    <span className={cn('shrink-0 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold', m.cls)}>
      <span
        className={cn(
          'h-1.5 w-1.5 rounded-full',
          phase === 'error' ? 'bg-err-solid' : phase === 'ready' ? 'bg-ok-solid' : 'bg-warn-solid animate-pulse',
        )}
      />
      {m.label}
    </span>
  );
}
