'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Bell,
  FileCheck2,
  Landmark,
  Languages,
  Lock,
  ScanText,
  ShieldCheck,
  Ship,
} from 'lucide-react';
import { useHydratedReducedMotion } from '@/lib/hooks/use-hydrated-reduced-motion';
import {
  FREIGHT_PILLARS,
  HIGHWAY_MILESTONES,
  VESSEL_CALLOUTS,
  clamp01,
  computeFreightDriveState,
  computeHighwayCorridorState,
  computeVesselStageState,
} from '@/lib/landing/scroll-journey';

function SideProfileTruckSvg({ wheelDeg }: { wheelDeg: number }) {
  const wheels = [56, 86, 116, 286, 356];
  return (
    <svg
      viewBox="0 0 420 116"
      aria-hidden="true"
      className="w-[290px] sm:w-[370px] lg:w-[440px] h-auto drop-shadow-[0_10px_14px_rgba(4,20,18,0.22)]"
    >
      {/* 40ft corrugated steel container */}
      <rect x="8" y="12" width="268" height="74" rx="2.5" fill="#DCE2E0" stroke="#7A8A84" strokeWidth="1.5" />
      {Array.from({ length: 24 }, (_, i) => (
        <line
          key={i}
          x1={18 + i * 10.8}
          y1="15"
          x2={18 + i * 10.8}
          y2="83"
          stroke="#B7C2BE"
          strokeWidth="2.4"
        />
      ))}
      {/* ExportOps institutional brand accent band on container */}
      <rect x="8" y="68" width="268" height="6" fill="#165144" />
      <rect x="20" y="22" width="38" height="10" rx="1.5" fill="#165144" />
      <rect x="64" y="25" width="20" height="4" rx="1" fill="#41B784" />

      {/* Trailer chassis & flatbed */}
      <rect x="6" y="86" width="290" height="8" rx="1.5" fill="#1B2624" />
      <rect x="148" y="92" width="90" height="7" rx="1.5" fill="#2A3936" />

      {/* Tractor fifth wheel coupling */}
      <rect x="276" y="74" width="24" height="14" rx="2" fill="#1F2E2B" />

      {/* Tractor cab */}
      <path
        d="M300 22 H368 C377 22 384 28 388 38 L398 62 C400 66 401 70 401 75 V92 H296 V26 C296 23.8 297.8 22 300 22 Z"
        fill="#162220"
        stroke="#364A45"
        strokeWidth="1.5"
      />
      {/* Cab windshield & side window */}
      <path d="M350 30 H374 L384 54 H350 Z" fill="#0B1413" stroke="#41B784" strokeOpacity="0.45" strokeWidth="1" />
      <rect x="312" y="30" width="30" height="24" rx="2" fill="#0B1413" />
      {/* Grille & headlight */}
      <rect x="386" y="65" width="12" height="14" rx="1.5" fill="#273834" />
      <rect x="394" y="81" width="7" height="5" rx="1" fill="#D2E3AA" />
      {/* Fuel tank */}
      <rect x="304" y="80" width="36" height="12" rx="3" fill="#2A3C38" />

      {/* Rotating wheels */}
      {wheels.map((cx) => (
        <g key={cx} transform={`translate(${cx}, 96)`}>
          <circle r="16" fill="#0D1413" stroke="#2D3D39" strokeWidth="1.5" />
          <circle r="9.5" fill="#3B4D48" />
          <g transform={`rotate(${wheelDeg})`}>
            <line x1="-7" y1="0" x2="7" y2="0" stroke="#DCE2E0" strokeWidth="1.8" />
            <line x1="0" y1="-7" x2="0" y2="7" stroke="#DCE2E0" strokeWidth="1.8" />
          </g>
          <circle r="3" fill="#162220" />
        </g>
      ))}
    </svg>
  );
}

function TopDownTruckSvg() {
  return (
    <svg
      viewBox="0 0 84 220"
      aria-hidden="true"
      className="w-[58px] lg:w-[68px] h-auto drop-shadow-[0_14px_20px_rgba(0,0,0,0.6)]"
    >
      {/* 40ft container roof (top-down corrugated ribs) */}
      <rect x="12" y="6" width="60" height="146" rx="3" fill="#DDE3E1" stroke="#85958F" strokeWidth="1.5" />
      {Array.from({ length: 18 }, (_, i) => (
        <line
          key={i}
          x1="15"
          y1={14 + i * 7.6}
          x2="69"
          y2={14 + i * 7.6}
          stroke="#B9C4C0"
          strokeWidth="2.2"
        />
      ))}
      {/* Brand roof strip */}
      <rect x="12" y="132" width="60" height="7" fill="#165144" />
      {/* Corner twist-lock castings */}
      <rect x="12" y="6" width="6" height="6" fill="#5D6D68" />
      <rect x="66" y="6" width="6" height="6" fill="#5D6D68" />
      <rect x="12" y="146" width="6" height="6" fill="#5D6D68" />
      <rect x="66" y="146" width="6" height="6" fill="#5D6D68" />

      {/* Coupling deck */}
      <rect x="26" y="152" width="32" height="12" fill="#1E2D2A" />

      {/* Side mirrors */}
      <rect x="6" y="182" width="8" height="4" rx="1" fill="#3B4D48" />
      <rect x="70" y="182" width="8" height="4" rx="1" fill="#3B4D48" />

      {/* Tractor cab roof pointing downward */}
      <path
        d="M16 164 H68 C71 164 73 166 73 169 V199 C73 206 67 212 60 212 H24 C17 212 11 206 11 199 V169 C11 166 13 164 16 164 Z"
        fill="#162220"
        stroke="#3D524C"
        strokeWidth="1.5"
      />
      {/* Cab windshield at bottom */}
      <path d="M18 194 H66 L62 206 H22 Z" fill="#0A1312" stroke="#41B784" strokeOpacity="0.5" strokeWidth="1" />
      {/* Headlight beams */}
      <rect x="17" y="210" width="9" height="3" rx="1" fill="#D2E3AA" />
      <rect x="58" y="210" width="9" height="3" rx="1" fill="#D2E3AA" />
    </svg>
  );
}

const MILESTONE_ICONS = [Languages, ShieldCheck, Landmark, Bell] as const;
const CALLOUT_ICONS = {
  'human-confirmed': FileCheck2,
  'audit-ready': ShieldCheck,
  'bondiq-control': Landmark,
  'rls-isolation': Lock,
  'bank-submission': Ship,
} as const;

export default function ScrollFreightJourney() {
  const reducedMotion = useHydratedReducedMotion();

  const act1Ref = useRef<HTMLDivElement | null>(null);
  const act2Ref = useRef<HTMLDivElement | null>(null);
  const act3Ref = useRef<HTMLDivElement | null>(null);

  const [progress, setProgress] = useState({ act1: 0, act2: 0, act3: 0 });

  useEffect(() => {
    if (reducedMotion) return;

    let rafId = 0;

    const measureSection = (el: HTMLDivElement | null): number => {
      if (!el) return 0;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const scrollable = Math.max(1, rect.height - vh * 0.45);
      return clamp01((vh * 0.4 - rect.top) / scrollable);
    };

    const update = () => {
      rafId = 0;
      const next = {
        act1: measureSection(act1Ref.current),
        act2: measureSection(act2Ref.current),
        act3: measureSection(act3Ref.current),
      };
      setProgress((prev) =>
        Math.abs(prev.act1 - next.act1) < 0.002 &&
        Math.abs(prev.act2 - next.act2) < 0.002 &&
        Math.abs(prev.act3 - next.act3) < 0.002
          ? prev
          : next,
      );
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [reducedMotion]);

  const act1 = computeFreightDriveState(progress.act1, reducedMotion);
  const act2 = computeHighwayCorridorState(progress.act2, reducedMotion);
  const act3 = computeVesselStageState(progress.act3, reducedMotion);

  const topLeft = VESSEL_CALLOUTS.find((c) => c.position === 'top-left')!;
  const topRight = VESSEL_CALLOUTS.find((c) => c.position === 'top-right')!;
  const midLeft = VESSEL_CALLOUTS.find((c) => c.position === 'mid-left')!;
  const midRight = VESSEL_CALLOUTS.find((c) => c.position === 'mid-right')!;
  const bottomCenter = VESSEL_CALLOUTS.find((c) => c.position === 'bottom-center')!;

  return (
    <div
      data-testid="scroll-freight-journey"
      className="relative"
      style={{ overflowX: 'clip' }}
    >
      {/* ================================================================= */}
      {/* ACT 1: HORIZONTAL FREIGHT DRIVE (CANVAS SKY + DARK TARMAC STAGE)  */}
      {/* ================================================================= */}
      <section
        aria-labelledby="freight-drive-heading"
        ref={act1Ref}
        className="relative lg:min-h-[145vh] border-b border-line bg-canvas"
      >
        <div className="lg:sticky lg:top-16 flex flex-col justify-between">
          {/* Upper sky/horizon stage with giant parallax ghost text & rolling container truck */}
          <div className="relative overflow-hidden bg-canvas pt-8 sm:pt-10 pb-0">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 relative z-10">
              <div className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface-1 px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums text-ink-2">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-[#165144] dark:bg-[#41B784]"
                />
                <span data-testid="freight-speed-readout">
                  {String(act1.speedKmh).padStart(2, '0')} KM/H
                </span>
                <span className="text-ink-3 hidden sm:inline">· DHAKA → CHATTOGRAM</span>
              </div>
              <span className="font-mono text-[11px] uppercase tracking-wider text-ink-3">
                Step {String(act1.activePillarIndex + 1).padStart(2, '0')} / 04
              </span>
            </div>

            {/* Giant subtle background display typography sliding in parallax */}
            <div
              aria-hidden="true"
              className="pointer-events-none select-none overflow-hidden py-4 sm:py-6"
            >
              <div
                className="whitespace-nowrap font-display font-extrabold uppercase tracking-[-0.04em] text-[5rem] sm:text-[8.5rem] lg:text-[11rem] leading-[0.88] text-ink-1/[0.06] dark:text-white/[0.06] will-change-transform"
                style={{ transform: `translate3d(${act1.watermarkShiftPct}%, 0, 0)` }}
              >
                PRE-SHIPMENT CONTROL · EXPORT FLOW
              </div>
            </div>

            {/* Side-profile 40ft container truck riding along the horizon edge */}
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 -mt-16 sm:-mt-24 lg:-mt-28">
              <div
                data-testid="freight-truck-side"
                className="will-change-transform"
                style={{ transform: `translate3d(${act1.truckOffsetPct}%, 0, 0)` }}
              >
                <SideProfileTruckSvg wheelDeg={act1.wheelDeg} />
              </div>
            </div>
          </div>

          {/* Lower bold dark tarmac band with editorial headline + 4 horizontal pillars */}
          <div className="dark-stage bg-[#071513] text-white border-t border-white/10">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
                <div className="lg:col-span-7 space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#D2E3AA]">
                    End-to-end pre-shipment control
                  </p>
                  <h2
                    id="freight-drive-heading"
                    className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold font-display uppercase tracking-[-0.025em] leading-[1.06] text-white"
                  >
                    Everything your export desk needs.{' '}
                    <span className="text-white/60">Under one control tower.</span>
                  </h2>
                </div>
                <p className="lg:col-span-5 text-sm sm:text-base text-white/80 leading-relaxed">
                  From factory commercial invoices to Chittagong vessel cut-off, ExportOps checks
                  every document set in English and{' '}
                  <span className="font-bengali leading-relaxed">বাংলা</span> so your bank finds
                  zero discrepancies.
                </p>
              </div>

              {/* 4 Freight Workflow Pillars */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pt-2">
                {FREIGHT_PILLARS.map((pillar, idx) => {
                  const active = idx === act1.activePillarIndex;
                  return (
                    <div
                      key={pillar.step}
                      className={`rounded-xl border p-5 space-y-2.5 transition-colors ${
                        active
                          ? 'border-[#41B784]/60 bg-white/[0.05]'
                          : 'border-white/12 bg-white/[0.02]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold tabular-nums text-[#41B784]">
                          {pillar.step}
                        </span>
                        <ScanText
                          aria-hidden="true"
                          className={`w-4 h-4 ${active ? 'text-[#D2E3AA]' : 'text-white/45'}`}
                        />
                      </div>
                      <h3 className="text-sm sm:text-base font-bold font-display uppercase tracking-wide text-white">
                        {pillar.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
                        {pillar.summary.includes('বাংলা') ? (
                          <>
                            {pillar.summary.split('বাংলা')[0]}
                            <span className="font-bengali leading-relaxed">বাংলা</span>
                            {pillar.summary.split('বাংলা').slice(1).join('বাংলা')}
                          </>
                        ) : (
                          pillar.summary
                        )}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* ACT 2: VERTICAL CENTER HIGHWAY CORRIDOR (SPLIT MILESTONES)        */}
      {/* ================================================================= */}
      <section
        aria-labelledby="highway-corridor-heading"
        ref={act2Ref}
        className="relative bg-canvas border-b border-line"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-[1fr_144px_1fr] gap-8 lg:gap-10">
          {/* Left sticky editorial column */}
          <div className="py-12 lg:py-20 flex flex-col justify-between lg:sticky lg:top-16 lg:h-[calc(100svh-4rem)]">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface-1 px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums text-ink-2">
                <span>{String(act2.speedKmh).padStart(2, '0')} KM/H</span>
                <span className="text-ink-3">· MILESTONE CORRIDOR</span>
              </div>
              <h2
                id="highway-corridor-heading"
                className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold font-display uppercase tracking-[-0.03em] leading-[1.05] text-ink-1"
              >
                <span className="text-ink-3 block">Reliability</span>
                at every milestone.
              </h2>
            </div>

            <p className="mt-6 lg:mt-0 text-sm text-ink-2 leading-relaxed max-w-sm">
              Every invoice, packing list, LC, B/L, and UD moves through one auditable timeline —
              predictably, transparently, and verified before the bank sees a single page.
            </p>
          </div>

          {/* Center vertical black highway lane with pinned top-down truck */}
          <div
            aria-hidden="true"
            className="hidden lg:flex relative justify-center bg-[#071513] border-x border-white/10"
            style={{
              backgroundImage:
                'repeating-linear-gradient(to bottom, rgba(255,255,255,0.16) 0px, rgba(255,255,255,0.16) 24px, transparent 24px, transparent 64px)',
              backgroundSize: '2px 64px',
              backgroundRepeat: 'repeat-y',
              backgroundPosition: `center ${-act2.laneDashOffsetPx}px`,
            }}
          >
            <div className="sticky top-[34vh] h-fit py-6">
              <TopDownTruckSvg />
            </div>
          </div>

          {/* Right milestone checkpoints column */}
          <div className="pb-14 lg:py-20 space-y-6 lg:space-y-12">
            {HIGHWAY_MILESTONES.map((ms, idx) => {
              const Icon = MILESTONE_ICONS[idx % MILESTONE_ICONS.length];
              const active = idx === act2.activeMilestoneIndex;
              return (
                <article
                  key={ms.id}
                  className={`rounded-2xl border p-6 space-y-3 transition-colors ${
                    active
                      ? 'border-[#165144] dark:border-[#41B784] bg-surface-1 shadow-sm'
                      : 'border-line bg-surface-1'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface-2 text-[#165144] dark:text-[#41B784]">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-3 tabular-nums">
                      {ms.tag}
                    </span>
                  </div>
                  <h3 className="text-base sm:text-lg font-bold font-display text-ink-1 leading-snug">
                    {ms.title.includes('বাংলা') ? (
                      <>
                        {ms.title.split('বাংলা')[0]}
                        <span className="font-bengali leading-relaxed">বাংলা</span>
                        {ms.title.split('বাংলা').slice(1).join('বাংলা')}
                      </>
                    ) : (
                      ms.title
                    )}
                  </h3>
                  <p className="text-sm text-ink-2 leading-relaxed">{ms.body}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* ACT 3: DOCK HANDOVER -> TOP-DOWN OCEAN CONTAINER VESSEL ZOOM-OUT  */}
      {/* ================================================================= */}
      <section
        aria-labelledby="vessel-stage-heading"
        ref={act3Ref}
        className="dark-stage relative lg:min-h-[145vh] bg-[#041417] text-white"
      >
        <div className="lg:sticky lg:top-16 lg:h-[calc(100svh-4rem)] min-h-[680px] relative overflow-hidden flex items-center py-16 lg:py-10">
          {/* Top-down container vessel ocean plate zooming smoothly from 1.38x -> 1.0x */}
          <div aria-hidden="true" className="absolute inset-0 select-none pointer-events-none">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              data-testid="ocean-vessel-image"
              src="/images/ocean-vessel-topdown.jpg"
              alt=""
              loading="lazy"
              className="h-full w-full object-cover object-center will-change-transform"
              style={{
                transform: `scale(${act3.vesselScale}) translate3d(0, ${act3.vesselTranslateYPx}px, 0)`,
              }}
            />
            {/* Deep ocean edge vignettes guarantee >= 7:1 contrast behind all 5 callouts while keeping ship clear */}
            <div className="absolute inset-0 bg-gradient-to-r from-[#041417]/85 via-[#041417]/20 to-[#041417]/85" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#041417]/92 via-transparent to-[#041417]/65" />
          </div>

          {/* 5 Symmetrical Compliance Callouts Surrounding the Vessel */}
          <div className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col justify-between gap-8 lg:gap-10">
            <h2 id="vessel-stage-heading" className="sr-only">
              Built for maritime export compliance from factory floor to container ship
            </h2>

            {/* Row 1: Top-left + Center Vessel Window + Top-right */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
              {[topLeft, null, topRight].map((callout, i) => {
                if (!callout) return <div key={`spacer-top-${i}`} className="hidden lg:block" />;
                const Icon = CALLOUT_ICONS[callout.id as keyof typeof CALLOUT_ICONS];
                const alignRight = callout.position === 'top-left';
                return (
                  <div
                    key={callout.id}
                    className={`rounded-xl bg-[#041417]/75 lg:bg-[#041417]/55 backdrop-blur-sm border border-white/15 p-5 space-y-2 ${
                      alignRight ? 'lg:text-right' : 'lg:text-left'
                    }`}
                  >
                    <div
                      className={`inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#41B784]/15 border border-[#41B784]/35 text-[#D2E3AA] ${
                        alignRight ? 'lg:ml-auto' : ''
                      }`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <h3 className="text-sm sm:text-base font-bold font-display uppercase tracking-wide text-white">
                      {callout.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
                      {callout.body}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Row 2: Mid-left + Center Vessel Window + Mid-right */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
              {[midLeft, null, midRight].map((callout, i) => {
                if (!callout) return <div key={`spacer-mid-${i}`} className="hidden lg:block" />;
                const Icon = CALLOUT_ICONS[callout.id as keyof typeof CALLOUT_ICONS];
                const alignRight = callout.position === 'mid-left';
                return (
                  <div
                    key={callout.id}
                    className={`rounded-xl bg-[#041417]/75 lg:bg-[#041417]/55 backdrop-blur-sm border border-white/15 p-5 space-y-2 ${
                      alignRight ? 'lg:text-right' : 'lg:text-left'
                    }`}
                  >
                    <div
                      className={`inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#41B784]/15 border border-[#41B784]/35 text-[#D2E3AA] ${
                        alignRight ? 'lg:ml-auto' : ''
                      }`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <h3 className="text-sm sm:text-base font-bold font-display uppercase tracking-wide text-white">
                      {callout.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
                      {callout.body}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Row 3: Bottom-center callout + Rule Catalogue link */}
            <div className="max-w-lg mx-auto text-center rounded-xl bg-[#041417]/80 backdrop-blur-sm border border-white/15 px-6 py-5 space-y-2.5">
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#41B784]/15 border border-[#41B784]/35 text-[#D2E3AA]">
                <Ship className="w-4 h-4" aria-hidden="true" />
              </div>
              <h3 className="text-base font-bold font-display uppercase tracking-wide text-white">
                {bottomCenter.title}
              </h3>
              <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
                {bottomCenter.body}
              </p>
              <div className="pt-1">
                <Link
                  href="/help#rules"
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#D2E3AA] hover:text-white underline underline-offset-4 transition-colors"
                >
                  <span>Inspect all 28 compliance rules (R01–R28)</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
