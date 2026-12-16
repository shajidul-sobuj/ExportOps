'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  BellRing,
  Check,
  ClipboardCheck,
  FileCheck2,
  Landmark,
  ListChecks,
  Lock,
  Scale,
  ScanText,
  Ship,
  UserCheck,
  type LucideIcon,
} from 'lucide-react';
import { useHydratedReducedMotion } from '@/lib/hooks/use-hydrated-reduced-motion';
import {
  DESK_SERVICES,
  DOCK_DOCUMENTS,
  FILM_CHAPTERS,
  ROAD_MILESTONES,
  SEA_CALLOUTS,
  clamp01,
  computeFilmFrame,
  easeInOutCubic,
  lerp,
  roadGeometry,
  roadPathD,
  segment,
  type DeskServiceIcon,
} from '@/lib/landing/scroll-journey';
import { SideTruckScene, TopDownTruck } from './freight-art';

const SERVICE_ICONS: Record<DeskServiceIcon, LucideIcon> = {
  scan: ScanText,
  review: ClipboardCheck,
  rules: ListChecks,
  ledger: Landmark,
  alerts: BellRing,
  pack: FileCheck2,
};
const CALLOUT_ICONS: LucideIcon[] = [UserCheck, Scale, Lock, Ship];

const HEADER_PX = 64;
const FILM_HEIGHT_VH = 900;
const DESKTOP_QUERY = '(min-width: 1024px)';

/** Renders "বাংলা" inside copy with the Bengali face; everything else stays plain text. */
function WithBengali({ text }: { text: string }) {
  const parts = text.split('বাংলা');
  if (parts.length === 1) return <>{text}</>;
  return (
    <>
      {parts.map((part, i) => (
        <span key={i}>
          {part}
          {i < parts.length - 1 && <span className="font-bengali leading-relaxed">বাংলা</span>}
        </span>
      ))}
    </>
  );
}

function subscribeDesktop(onChange: () => void) {
  const mq = window.matchMedia(DESKTOP_QUERY);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}

function useIsDesktop(): boolean {
  return useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => false,
  );
}

/* ================================================================== */
/* Pinned film (≥1024px, motion allowed)                               */
/* ================================================================== */

function PinnedFilm() {
  const reducedMotion = useHydratedReducedMotion();
  const isDesktop = useIsDesktop();
  const enabled = isDesktop && !reducedMotion;

  const outerRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [p, setP] = useState(0);
  const [size, setSize] = useState({ w: 1440, h: 836, trackOverflow: 0 });

  useEffect(() => {
    if (!enabled) return;
    let raf = 0;
    const measure = () => {
      const stage = stageRef.current;
      const track = trackRef.current;
      if (!stage) return;
      const trackOverflow = track
        ? Math.max(0, track.scrollWidth - (track.parentElement?.clientWidth ?? track.clientWidth))
        : 0;
      setSize((prev) =>
        prev.w === stage.clientWidth && prev.h === stage.clientHeight && prev.trackOverflow === trackOverflow
          ? prev
          : { w: stage.clientWidth, h: stage.clientHeight, trackOverflow },
      );
    };
    const update = () => {
      raf = 0;
      const outer = outerRef.current;
      const stage = stageRef.current;
      if (!outer || !stage) return;
      const travel = outer.offsetHeight - stage.offsetHeight;
      const next = travel > 0 ? clamp01((HEADER_PX - outer.getBoundingClientRect().top) / travel) : 0;
      setP((prev) => (Math.abs(prev - next) < 0.0004 ? prev : next));
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };
    const onResize = () => {
      measure();
      onScroll();
    };
    measure();
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    };
  }, [enabled]);

  const jumpTo = useCallback((start: number) => {
    const outer = outerRef.current;
    const stage = stageRef.current;
    if (!outer || !stage) return;
    const travel = outer.offsetHeight - stage.offsetHeight;
    const top = outer.getBoundingClientRect().top + window.scrollY - HEADER_PX + start * travel + 2;
    window.scrollTo({ top, behavior: 'smooth' });
  }, []);

  const f = computeFilmFrame(p, size.w, size.h);
  const geo = roadGeometry(size.w, size.h);
  const rise = easeInOutCubic(segment(p, 0.13, 0.19));
  const truckScale = lerp(1, 0.74, rise);
  const groundPct = f.groundFrac * 100;
  const headlineTop = lerp(50, 13, f.seaHeadlineLift);

  return (
    <section
      ref={outerRef}
      aria-labelledby="journey-film-title"
      data-testid="journey-film"
      className="relative hidden lg:block motion-reduce:!hidden print:!hidden"
      style={{ height: `${FILM_HEIGHT_VH}vh` }}
    >
      <div
        ref={stageRef}
        className="sticky top-16 h-[calc(100vh-4rem)] overflow-hidden bg-canvas border-b border-line"
      >
        <h2 id="journey-film-title" className="sr-only">
          From factory dock to vessel cut-off: how ExportOps checks one shipment
        </h2>

        {/* Giant marquee riding on the horizon, behind the truck (SVG text: purely decorative) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 select-none text-ink-1/[0.07] will-change-transform"
          style={{ bottom: `${groundPct}%`, transform: `translate3d(${f.marqueeX}%, 0, 0)` }}
        >
          <svg className="block h-[10.5rem] w-[300vw] overflow-visible">
            <text
              x="0"
              y="100%"
              dy="-0.02em"
              className="fill-current font-display font-extrabold"
              style={{ fontSize: '12.5rem', letterSpacing: '-0.045em' }}
            >
              READ · CONFIRM · CHECK · SUBMIT
            </text>
          </svg>
        </div>

        {/* Chapter 01 copy · factory dock */}
        <div
          className="absolute right-[6%] top-[9%] w-[min(420px,34vw)] space-y-5"
          style={{
            opacity: f.dockCopy,
            transform: `translate3d(0, ${(1 - f.dockCopy) * -16}px, 0)`,
            pointerEvents: f.dockCopy > 0.5 ? 'auto' : 'none',
          }}
        >
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#165144] dark:text-[#41B784]">
            01 · Factory dock
          </p>
          <h3 className="font-display text-[2.75rem] font-bold leading-[1.02] tracking-[-0.03em] text-ink-1">
            Five documents.
            <br />
            <span className="text-ink-3">One shipment.</span>
          </h3>
          <p className="text-sm leading-relaxed text-ink-2">
            Before the container leaves the factory, ExportOps reads every paper that travels with
            it — in English and <span className="font-bengali leading-relaxed">বাংলা</span>.
          </p>
          <ul className="divide-y divide-line border-y border-line">
            {DOCK_DOCUMENTS.map((doc, i) => {
              const read = i < f.docsChecked;
              return (
                <li key={doc.code} className="flex items-center gap-3 py-2.5 text-sm">
                  <span className="w-9 font-mono text-[11px] font-bold tabular-nums text-ink-3">
                    {doc.code}
                  </span>
                  <span className="flex-1 text-ink-1">{doc.name}</span>
                  <span
                    className={`inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-wider transition-colors duration-300 ${
                      read ? 'text-[#165144] dark:text-[#41B784]' : 'text-ink-3'
                    }`}
                  >
                    {read ? <Check aria-hidden="true" className="h-3.5 w-3.5" /> : null}
                    {read ? 'Read' : 'Queued'}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Dark ground band · chapter 02 copy and service track */}
        <div
          className="dark-stage absolute inset-x-0 bottom-0 overflow-hidden border-t border-line-strong bg-[#0B1110] text-[#F2F6F4] dark:bg-[#090B0B]"
          style={{ height: `${groundPct}%` }}
        >
          <div
            className="mx-auto flex h-full max-w-6xl flex-col px-8 pt-12"
            style={{
              opacity: f.deskCopy,
              pointerEvents: f.deskCopy > 0.5 ? 'auto' : 'none',
            }}
          >
            <div className="grid grid-cols-12 items-end gap-8">
              <div className="col-span-7 space-y-3">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D2E3AA]">
                  02 · Export desk
                </p>
                <h3 className="font-display text-[2.6rem] font-bold leading-[1.04] tracking-[-0.03em] text-[#F2F6F4]">
                  Everything your export desk needs.{' '}
                  <span className="text-[#8FA39C]">Under one control tower.</span>
                </h3>
              </div>
              <p className="col-span-5 text-sm leading-relaxed text-[#B9C7C2]">
                From the LC draft to the bank counter: one place to read, confirm and check every
                document set, with balances and deadlines kept in step.
              </p>
            </div>

            <div className="mt-10 overflow-hidden">
              <div
                ref={trackRef}
                className="flex w-max will-change-transform"
                style={{ transform: `translate3d(${-f.trackProgress * size.trackOverflow}px, 0, 0)` }}
              >
                {DESK_SERVICES.map((svc, i) => {
                  const Icon = SERVICE_ICONS[svc.icon];
                  const active = i === f.activeService;
                  return (
                    <div
                      key={svc.title}
                      className="relative w-[290px] shrink-0 space-y-2.5 border-l border-[#26302D] py-1 pl-6 pr-8"
                    >
                      <span
                        aria-hidden="true"
                        className={`absolute -left-px top-0 h-full w-px transition-colors duration-500 ${
                          active ? 'bg-[#41B784]' : 'bg-transparent'
                        }`}
                      />
                      <Icon
                        aria-hidden="true"
                        className={`h-5 w-5 transition-colors duration-500 ${
                          active ? 'text-[#41B784]' : 'text-[#8FA39C]'
                        }`}
                      />
                      <h4 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F2F6F4]">
                        {svc.title}
                      </h4>
                      <p className="text-[13px] leading-relaxed text-[#A9B8B3]">
                        <WithBengali text={svc.body} />
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Side-view truck sitting on the ground line */}
        <div
          aria-hidden="true"
          className="absolute w-[min(500px,36vw)] origin-bottom-left will-change-transform"
          style={{
            bottom: `${groundPct}%`,
            left: `${5 + f.truckX * 100}%`,
            opacity: f.sideTruckOpacity,
            transform: `scale(${truckScale})`,
          }}
        >
          <SideTruckScene
            containerLift={f.containerLift}
            spreaderLift={f.spreaderLift}
            wheelDeg={f.wheelDeg}
          />
        </div>

        {/* Chapter 03 · top-down road */}
        <div
          className="absolute inset-0 bg-canvas"
          style={{ opacity: f.roadOpacity, pointerEvents: f.roadOpacity > 0.5 ? 'auto' : 'none' }}
        >
          <svg
            aria-hidden="true"
            className="absolute inset-0 h-full w-full"
            viewBox={`0 0 ${size.w} ${size.h}`}
          >
            <g transform={`translate(0 ${-f.cameraY})`}>
              <path d={roadPathD(geo)} fill="none" strokeWidth="104" className="stroke-[#0E1312] dark:stroke-[#2A3230]" />
              <path d={roadPathD(geo)} fill="none" strokeWidth="96" className="stroke-[#1A2120] dark:stroke-[#1F2624]" />
              <path
                d={roadPathD(geo)}
                fill="none"
                strokeWidth="2.5"
                strokeDasharray="24 28"
                className="stroke-[#6E7D78]"
              />
            </g>
          </svg>

          <div
            aria-hidden="true"
            className="absolute w-[150px] will-change-transform"
            style={{
              left: f.truck.x,
              top: f.truck.y - f.cameraY,
              transform: `translate(-50%, -50%) rotate(${f.truck.angle}deg)`,
            }}
          >
            <TopDownTruck />
          </div>

          <div
            className="absolute left-[6%] top-[46%] w-[min(400px,30vw)] space-y-4"
            style={{ opacity: f.roadCopy, transform: `translate3d(0, ${(1 - f.roadCopy) * 18}px, 0)` }}
          >
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#165144] dark:text-[#41B784]">
              03 · Dhaka → Chattogram
            </p>
            <h3 className="font-display text-[3rem] font-bold leading-[1] tracking-[-0.035em] text-ink-1">
              <span className="text-ink-3">Reliability</span>
              <br />
              at every milestone.
            </h3>
            <p className="text-sm leading-relaxed text-ink-2">
              The same confirmed documents always give the same result. Each check cites its rule,
              explains why a bank would reject it, and shows the fix.
            </p>
          </div>

          <ol className="absolute right-[6%] top-[14%] w-[min(380px,28vw)] space-y-7">
            {ROAD_MILESTONES.map((m, i) => {
              const shown = i < f.milestonesShown;
              return (
                <li
                  key={m.tag}
                  className="space-y-1.5 transition-[opacity,transform] duration-500 ease-out"
                  style={{
                    opacity: shown ? 1 : 0,
                    transform: shown ? 'translateY(0)' : 'translateY(14px)',
                  }}
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-[11px] font-bold tabular-nums text-[#165144] dark:text-[#41B784]">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-3">
                      {m.tag}
                    </span>
                    <span className="ml-auto font-mono text-[10px] tabular-nums text-ink-3">
                      {m.rules}
                    </span>
                  </div>
                  <h4 className="font-display text-lg font-bold tracking-tight text-ink-1">{m.title}</h4>
                  <p className="text-[13px] leading-relaxed text-ink-2">{m.body}</p>
                </li>
              );
            })}
          </ol>
        </div>

        {/* Chapter 04 · port and sea */}
        <div
          className="dark-stage absolute inset-0 overflow-hidden bg-[#071A1D] text-[#F2F6F4]"
          style={{
            clipPath: `inset(${(1 - f.seaReveal) * 100}% 0 0 0)`,
            pointerEvents: f.seaReveal > 0.5 ? 'auto' : 'none',
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/ocean-vessel-topdown.jpg"
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover will-change-transform"
            style={{ transform: `scale(${f.shipScale})`, transformOrigin: '50% 45%' }}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#041416]/75 via-[#041416]/10 to-[#041416]/80" />

          <div
            className="absolute inset-x-0 mx-auto max-w-3xl px-8 text-center"
            style={{
              top: `${headlineTop}%`,
              opacity: f.seaHeadline,
              transform: `translate3d(0, ${-50 * (1 - f.seaHeadlineLift)}%, 0) scale(${lerp(1, 0.78, f.seaHeadlineLift)})`,
              transformOrigin: '50% 0',
            }}
          >
            <p className="mb-4 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D2E3AA]">
              04 · Chattogram port · vessel cut-off
            </p>
            <h3 className="font-display text-[4.25rem] font-bold leading-[0.98] tracking-[-0.04em] text-[#F2F6F4]">
              Compliance that works as hard as your floor does.
            </h3>
          </div>

          {SEA_CALLOUTS.map((c, i) => {
            const Icon = CALLOUT_ICONS[i] ?? Ship;
            const shown = i < f.calloutsShown;
            const left = i % 2 === 0;
            const top = i < 2 ? '40%' : '64%';
            return (
              <div
                key={c.title}
                className={`absolute w-[260px] space-y-2 transition-[opacity,transform] duration-500 ease-out ${
                  left ? 'text-right' : 'text-left'
                }`}
                style={{
                  top,
                  [left ? 'right' : 'left']: 'calc(50% + 170px)',
                  opacity: shown ? 1 : 0,
                  transform: shown ? 'translateY(0)' : 'translateY(14px)',
                }}
              >
                <Icon
                  aria-hidden="true"
                  className={`h-5 w-5 text-[#D2E3AA] ${left ? 'ml-auto' : ''}`}
                />
                <h4 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F2F6F4]">
                  {c.title}
                </h4>
                <p className="text-[13px] leading-relaxed text-[#C4D2CD]">{c.body}</p>
              </div>
            );
          })}

          <div
            className="absolute inset-x-0 bottom-[7%] flex items-center justify-center gap-3"
            style={{ opacity: f.outro, pointerEvents: f.outro > 0.5 ? 'auto' : 'none' }}
          >
            <Link
              href="/signup"
              tabIndex={f.outro > 0.5 ? 0 : -1}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#D2E3AA] px-5 text-sm font-bold text-[#165144] transition-colors hover:bg-white"
            >
              <span>Start free 30-day pilot</span>
              <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
            </Link>
            <Link
              href="/help#rules"
              tabIndex={f.outro > 0.5 ? 0 : -1}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#F2F6F4]/30 px-5 text-sm font-medium text-[#F2F6F4] transition-colors hover:border-[#F2F6F4]/60"
            >
              <span>Browse the 28 rules</span>
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Telemetry chip and chapter rail */}
        <div
          aria-hidden="true"
          className="absolute left-6 top-6 inline-flex items-center gap-2 rounded-lg border border-line bg-surface-1/90 px-2.5 py-1 font-mono text-[11px] font-semibold text-ink-2 backdrop-blur"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#165144] dark:bg-[#41B784]" />
          <span className="tabular-nums" data-testid="journey-km">
            {String(f.kmToPort).padStart(3, '0')} km
          </span>
          <span className="text-ink-3">to Chattogram port</span>
        </div>

        <nav
          aria-label="Journey chapters"
          className="absolute right-5 top-1/2 -translate-y-1/2 rounded-xl border border-line bg-surface-1/90 p-1 backdrop-blur"
        >
          <ol className="space-y-0.5">
            {FILM_CHAPTERS.map((ch, i) => {
              const active = i === f.chapter;
              return (
                <li key={ch.id}>
                  <button
                    type="button"
                    onClick={() => jumpTo(ch.start)}
                    aria-current={active ? 'step' : undefined}
                    aria-label={`Chapter ${ch.index}: ${ch.label}`}
                    title={ch.label}
                    className={`flex items-center gap-1.5 rounded-md px-1.5 py-1.5 font-mono text-[10px] font-bold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
                      active ? 'bg-surface-2 text-ink-1' : 'text-ink-3 hover:text-ink-1'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`h-3.5 w-0.5 rounded-full ${
                        active ? 'bg-[#165144] dark:bg-[#41B784]' : 'bg-line-strong'
                      }`}
                    />
                    {ch.index}
                  </button>
                </li>
              );
            })}
          </ol>
          <div aria-hidden="true" className="mx-auto mb-1 mt-1.5 h-10 w-px bg-line">
            <div className="w-px bg-[#165144] dark:bg-[#41B784]" style={{ height: `${p * 100}%` }} />
          </div>
        </nav>
      </div>
    </section>
  );
}

/* ================================================================== */
/* Static journey (phones, reduced motion, print)                      */
/* ================================================================== */

const EYEBROW = 'font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#165144] dark:text-[#41B784]';

function StaticJourney() {
  return (
    <section
      aria-labelledby="journey-static-title"
      data-testid="journey-static"
      className="border-b border-line bg-canvas lg:hidden motion-reduce:!block print:!block"
    >
      <div className="mx-auto max-w-6xl space-y-16 px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
        <div className="max-w-2xl space-y-3">
          <p className={EYEBROW}>From factory dock to vessel cut-off</p>
          <h2
            id="journey-static-title"
            className="font-display text-3xl font-bold tracking-tight text-ink-1 sm:text-4xl"
          >
            One shipment, checked at every stop.
          </h2>
        </div>

        {/* 01 */}
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            <p className={EYEBROW}>01 · Factory dock</p>
            <h3 className="font-display text-2xl font-bold tracking-tight text-ink-1">
              Five documents. <span className="text-ink-3">One shipment.</span>
            </h3>
            <p className="text-sm leading-relaxed text-ink-2">
              ExportOps reads every paper that travels with the container — in English and{' '}
              <span className="font-bengali leading-relaxed">বাংলা</span>.
            </p>
          </div>
          <ul className="divide-y divide-line border-y border-line lg:col-span-7">
            {DOCK_DOCUMENTS.map((doc) => (
              <li key={doc.code} className="flex items-center gap-3 py-3 text-sm">
                <span className="w-10 font-mono text-[11px] font-bold tabular-nums text-ink-3">
                  {doc.code}
                </span>
                <span className="text-ink-1">{doc.name}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* 02 */}
        <div className="dark-stage -mx-4 space-y-8 bg-[#0B1110] px-4 py-12 text-[#F2F6F4] sm:-mx-6 sm:rounded-2xl sm:px-6 lg:mx-0 lg:px-10">
          <div className="max-w-2xl space-y-3">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D2E3AA]">
              02 · Export desk
            </p>
            <h3 className="font-display text-2xl font-bold tracking-tight text-[#F2F6F4]">
              Everything your export desk needs.{' '}
              <span className="text-[#8FA39C]">Under one control tower.</span>
            </h3>
          </div>
          <div className="grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
            {DESK_SERVICES.map((svc) => {
              const Icon = SERVICE_ICONS[svc.icon];
              return (
                <div key={svc.title} className="space-y-2 border-l border-[#26302D] pl-4">
                  <Icon aria-hidden="true" className="h-5 w-5 text-[#41B784]" />
                  <h4 className="font-display text-sm font-bold uppercase tracking-[0.06em]">
                    {svc.title}
                  </h4>
                  <p className="text-[13px] leading-relaxed text-[#A9B8B3]">
                    <WithBengali text={svc.body} />
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* 03 */}
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            <p className={EYEBROW}>03 · Dhaka → Chattogram</p>
            <h3 className="font-display text-2xl font-bold tracking-tight text-ink-1">
              <span className="text-ink-3">Reliability</span> at every milestone.
            </h3>
            <p className="text-sm leading-relaxed text-ink-2">
              The same confirmed documents always give the same result, with the rule, the reason
              and the fix.
            </p>
          </div>
          <ol className="relative space-y-7 border-l-2 border-ink-1/80 pl-6 lg:col-span-7">
            {ROAD_MILESTONES.map((m, i) => (
              <li key={m.tag} className="space-y-1">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[11px] font-bold tabular-nums text-[#165144] dark:text-[#41B784]">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-3">
                    {m.tag}
                  </span>
                  <span className="ml-auto font-mono text-[10px] tabular-nums text-ink-3">{m.rules}</span>
                </div>
                <h4 className="font-display text-base font-bold text-ink-1">{m.title}</h4>
                <p className="text-[13px] leading-relaxed text-ink-2">{m.body}</p>
              </li>
            ))}
          </ol>
        </div>

        {/* 04 */}
        <div className="dark-stage relative -mx-4 overflow-hidden bg-[#071A1D] text-[#F2F6F4] sm:-mx-6 sm:rounded-2xl lg:mx-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/ocean-vessel-topdown.jpg"
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover opacity-60"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#041416]/85 via-[#041416]/70 to-[#041416]/90" />
          <div className="relative space-y-8 px-4 py-14 sm:px-8 lg:px-10">
            <div className="max-w-2xl space-y-3">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D2E3AA]">
                04 · Vessel cut-off
              </p>
              <h3 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
                Compliance that works as hard as your floor does.
              </h3>
            </div>
            <div className="grid gap-6 sm:grid-cols-2">
              {SEA_CALLOUTS.map((c, i) => {
                const Icon = CALLOUT_ICONS[i] ?? Ship;
                return (
                  <div key={c.title} className="space-y-1.5">
                    <Icon aria-hidden="true" className="h-5 w-5 text-[#D2E3AA]" />
                    <h4 className="font-display text-sm font-bold uppercase tracking-[0.06em]">
                      {c.title}
                    </h4>
                    <p className="text-[13px] leading-relaxed text-[#C4D2CD]">{c.body}</p>
                  </div>
                );
              })}
            </div>
            <Link
              href="/signup"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#D2E3AA] px-5 text-sm font-bold text-[#165144] transition-colors hover:bg-white"
            >
              <span>Start free 30-day pilot</span>
              <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function ScrollFreightJourney() {
  return (
    <div data-testid="scroll-freight-journey" className="relative" style={{ overflowX: 'clip' }}>
      <PinnedFilm />
      <StaticJourney />
    </div>
  );
}
