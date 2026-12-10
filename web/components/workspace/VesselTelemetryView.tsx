'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  FileCheck2,
  Landmark,
  Printer,
  ShieldCheck,
  Ship,
} from 'lucide-react';
import { resolvePortPoint } from '@/components/workspace/ExportRouteMap';
import { daysUntilDhaka, formatDhakaDate } from '@/lib/format';
import type { ShipmentStatus } from '@/lib/documents/constants';

export interface VesselTelemetryShipment {
  id: string;
  reference: string;
  buyer_name: string | null;
  status: ShipmentStatus;
  port_of_loading: string | null;
  port_of_discharge: string | null;
  planned_ship_date: string | null;
  lc_number: string | null;
  docs_confirmed: number;
  docs_total: number;
  open_errors: number;
  open_warnings: number;
}

function readinessPercent(s: VesselTelemetryShipment): number {
  const base =
    s.status === 'closed'
      ? 100
      : s.status === 'shipped'
        ? 92
        : s.status === 'ready_to_ship'
          ? 80
          : s.status === 'in_progress'
            ? 52
            : 24;
  if (s.open_errors > 0) return Math.min(base, 42);
  return base;
}

/** Crisp vertical tick-mark progress meter matching deep-teal maritime telemetry */
export function TickProgressBar({
  percent,
  tone,
  ticks = 28,
}: {
  percent: number;
  tone: 'ok' | 'warn' | 'err';
  ticks?: number;
}) {
  const clamped = Math.max(4, Math.min(100, percent));
  const activeIdx = Math.min(ticks - 1, Math.max(0, Math.round((clamped / 100) * (ticks - 1))));
  const fillColor =
    tone === 'err' ? '#DD5555' : tone === 'warn' ? '#EFC352' : '#41B784';

  return (
    <div
      className="relative flex items-center gap-[3px] h-5 select-none"
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      {Array.from({ length: ticks }).map((_, idx) => {
        const isPassed = idx <= activeIdx;
        const isCurrent = idx === activeIdx;
        return (
          <span
            key={idx}
            className="relative flex items-center justify-center"
            style={{ width: 2 }}
          >
            <span
              className="block w-[2px] rounded-full transition-colors"
              style={{
                height: isCurrent ? 16 : 11,
                backgroundColor: isPassed ? fillColor : 'rgba(255,255,255,0.16)',
                opacity: isPassed ? (isCurrent ? 1 : 0.72) : 1,
              }}
            />
            {isCurrent && (
              <span
                className="absolute w-2.5 h-2.5 rounded-full border-2 border-[#062426] shadow-md"
                style={{ backgroundColor: '#ffffff', boxShadow: `0 0 8px ${fillColor}` }}
              />
            )}
          </span>
        );
      })}
    </div>
  );
}

interface DeckHotspot {
  id: string;
  label: string;
  detail: string;
  xPct: number;
  yPct: number;
  tone: 'err' | 'warn' | 'ok';
}

export default function VesselTelemetryView({
  shipments,
  selectedId: controlledSelectedId,
  onSelectId,
  previewMode = false,
}: {
  shipments: VesselTelemetryShipment[];
  selectedId?: string;
  onSelectId?: (id: string) => void;
  previewMode?: boolean;
}) {
  const [internalId, setInternalId] = useState<string>(shipments[0]?.id ?? '');
  const activeId = controlledSelectedId ?? internalId;
  const setActiveId = (id: string) => {
    setInternalId(id);
    onSelectId?.(id);
  };

  const selected = useMemo(() => {
    if (shipments.length === 0) return null;
    return shipments.find((s) => s.id === activeId) ?? shipments[0];
  }, [shipments, activeId]);

  const [activePinId, setActivePinId] = useState<string>('invoice');

  const aggregate = useMemo(() => {
    const total = shipments.length || 1;
    let clearCount = 0;
    let warnCount = 0;
    let errCount = 0;
    for (const s of shipments) {
      if (s.open_errors > 0) errCount += 1;
      else if (s.open_warnings > 0 || s.docs_confirmed < s.docs_total) warnCount += 1;
      else clearCount += 1;
    }
    const cleanPct = Math.round((clearCount / total) * 100);
    return { total: shipments.length, clearCount, warnCount, errCount, cleanPct };
  }, [shipments]);

  if (!selected) return null;

  const origin = resolvePortPoint(selected.port_of_loading, true);
  const dest = resolvePortPoint(selected.port_of_discharge, false);
  const dLeft = daysUntilDhaka(selected.planned_ship_date);
  const selPct = readinessPercent(selected);
  const selTone: 'err' | 'warn' | 'ok' =
    selected.open_errors > 0
      ? 'err'
      : selected.open_warnings > 0 || selected.docs_confirmed < selected.docs_total
        ? 'warn'
        : 'ok';

  const hotspots: DeckHotspot[] = [
    {
      id: 'invoice',
      label:
        selected.open_errors > 0
          ? `${selected.open_errors} Signal${selected.open_errors > 1 ? 's' : ''} Detected · R01–R28`
          : 'Invoice & LC Match Clear',
      detail:
        selected.open_errors > 0
          ? 'Commercial Invoice / LC discrepancy requires sign-off before bank submission.'
          : 'Prices, currency, and HS totals verified against LC terms.',
      xPct: 45,
      yPct: 47,
      tone: selected.open_errors > 0 ? 'err' : 'ok',
    },
    {
      id: 'packing',
      label:
        selected.docs_confirmed < selected.docs_total
          ? `Docs ${selected.docs_confirmed}/${selected.docs_total} Confirmed`
          : 'Packing List & Cartons Verified',
      detail:
        selected.docs_confirmed < selected.docs_total
          ? 'Pending document review in Review Studio.'
          : 'Carton counts, net/gross weights, and PO references aligned.',
      xPct: 54,
      yPct: 37,
      tone:
        selected.docs_confirmed < selected.docs_total || selected.open_warnings > 0
          ? 'warn'
          : 'ok',
    },
    {
      id: 'lc',
      label: selected.lc_number ? `LC ${selected.lc_number}` : 'No LC Linked Yet',
      detail: selected.lc_number
        ? 'Linked to BondIQ ledger for tolerance & expiry monitoring.'
        : 'Attach a Letter of Credit to activate full R01–R28 compliance checks.',
      xPct: 47,
      yPct: 64,
      tone: !selected.lc_number ? 'warn' : selected.open_errors > 1 ? 'err' : 'ok',
    },
    {
      id: 'vessel',
      label:
        dLeft === null
          ? 'Cut-off Unscheduled'
          : dLeft < 0
            ? `Cut-off Overdue (${Math.abs(dLeft)}d)`
            : `Vessel Cut-off · ${dLeft}d left`,
      detail: `${origin.code} → ${dest.code} · Planned ${formatDhakaDate(selected.planned_ship_date)}`,
      xPct: 50,
      yPct: 24,
      tone: dLeft !== null && dLeft < 0 ? 'err' : dLeft !== null && dLeft <= 5 ? 'warn' : 'ok',
    },
  ];

  const activePin = hotspots.find((h) => h.id === activePinId) ?? hotspots[0];

  // Deterministic 20-column telemetry dot matrix heights for the bottom-left signal breakdown
  const dotColumns = Array.from({ length: 20 }).map((_, i) => {
    const seed = ((i * 7 + aggregate.clearCount * 3 + aggregate.errCount * 5 + 4) % 7) + 2;
    const tone: 'ok' | 'warn' | 'err' =
      i < Math.max(2, Math.round((aggregate.errCount / Math.max(1, aggregate.total)) * 20))
        ? 'err'
        : i <
            Math.max(
              5,
              Math.round(
                ((aggregate.errCount + aggregate.warnCount) / Math.max(1, aggregate.total)) * 20
              )
            )
          ? 'warn'
          : 'ok';
    return { dots: seed, tone };
  });

  const detailHref = previewMode ? '/login' : `/shipments/${selected.id}`;
  const reportHref = previewMode ? '/login' : `/shipments/${selected.id}/report`;

  return (
    <div className="dark-stage rounded-2xl bg-[#051e20] border border-[#165144]/50 text-white overflow-hidden shadow-xl">
      {/* Top Deep-Teal Vessel Deck Canvas */}
      <div className="relative min-h-[380px] sm:min-h-[430px] flex flex-col justify-between overflow-hidden">
        {/* Background Aerial Deep-Teal Container Vessel */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/vessel-telemetry.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-85"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#041b1d]/85 via-[#062527]/40 to-[#041b1d]/80"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#051e20] via-transparent to-[#041b1d]/65"
        />

        {/* Top Bar inside Telemetry Canvas */}
        <div className="relative z-10 px-5 pt-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[#D2E3AA]">
              <Ship className="w-3.5 h-3.5" />
              <span>{previewMode ? 'Sample Vessel Deck Telemetry' : 'Shipments Deck Telemetry'}</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold font-display tracking-tight text-white mt-0.5">
              {selected.reference}{' '}
              <span className="text-white/60 font-normal text-sm">
                · {origin.code} → {dest.code}
              </span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-white/10 backdrop-blur-md border border-white/15 text-[11px] font-mono text-white/90">
              Region: {origin.code} / Global
            </span>
            <Link
              href={detailHref}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white text-[#062426] hover:bg-[#D2E3AA] font-semibold text-xs px-3 py-1.5 transition-colors shadow-sm"
            >
              <span>{previewMode ? 'Try Live Demo' : 'Open Workspace'}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Interactive Vessel Hotspot Layer (Desktop positioned over deck) */}
        <div className="relative z-10 flex-1 min-h-[220px] sm:min-h-[260px] px-4 py-4">
          {hotspots.map((pin) => {
            const isSelected = activePin.id === pin.id;
            const pinColor =
              pin.tone === 'err' ? '#DD5555' : pin.tone === 'warn' ? '#EFC352' : '#41B784';

            return (
              <button
                key={pin.id}
                type="button"
                onClick={() => setActivePinId(pin.id)}
                style={{ left: `${pin.xPct}%`, top: `${pin.yPct}%` }}
                aria-label={pin.label}
                className="hidden sm:flex absolute -translate-x-1/2 -translate-y-1/2 items-center gap-2 group focus:outline-none"
              >
                <span
                  className={`relative w-8 h-8 rounded-xl backdrop-blur-md border flex items-center justify-center transition-transform ${
                    isSelected ? 'scale-110 shadow-lg' : 'hover:scale-105'
                  }`}
                  style={{
                    backgroundColor: isSelected ? `${pinColor}38` : 'rgba(6, 36, 38, 0.78)',
                    borderColor: isSelected ? pinColor : 'rgba(255,255,255,0.28)',
                  }}
                >
                  {pin.tone === 'err' ? (
                    <AlertOctagon className="w-4 h-4 text-[#ff7b7b]" />
                  ) : pin.tone === 'warn' ? (
                    <AlertTriangle className="w-4 h-4 text-[#EFC352]" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-[#41B784]" />
                  )}
                </span>

                {isSelected && (
                  <span className="px-3 py-1.5 rounded-xl bg-[#041b1d]/92 backdrop-blur-md border border-white/20 text-left shadow-xl max-w-[230px]">
                    <span className="block text-[11px] font-bold text-white leading-tight">
                      {pin.label}
                    </span>
                    <span className="block text-[10px] text-white/70 mt-0.5 leading-snug">
                      {pin.detail}
                    </span>
                  </span>
                )}
              </button>
            );
          })}

          {/* Mobile Pin Selector Pills (< sm) */}
          <div className="sm:hidden flex flex-wrap gap-1.5 mb-3">
            {hotspots.map((pin) => {
              const isSelected = activePin.id === pin.id;
              return (
                <button
                  key={`m-${pin.id}`}
                  type="button"
                  onClick={() => setActivePinId(pin.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                    isSelected
                      ? 'bg-white text-[#062426] border-white'
                      : 'bg-[#041b1d]/80 text-white/80 border-white/20'
                  }`}
                >
                  {pin.label}
                </button>
              );
            })}
          </div>

          {/* Floating Glassmorphic Right Inspector Card (matching Images 2–3 MSC Aurora panel) */}
          <div className="sm:absolute sm:right-5 sm:top-3 sm:w-[280px] rounded-2xl bg-[#062325]/82 backdrop-blur-xl border border-white/18 p-4 space-y-3.5 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-mono text-sm font-bold text-white truncate">
                  {selected.reference}
                </div>
                <div className="text-[11px] text-white/65 truncate font-bengali">
                  {selected.buyer_name || 'Buyer not assigned'}
                </div>
              </div>
              <span
                className="px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0"
                style={{
                  backgroundColor:
                    selTone === 'err'
                      ? '#DD5555'
                      : selTone === 'warn'
                        ? '#EFC352'
                        : '#41B784',
                  color: selTone === 'err' ? '#ffffff' : '#062426',
                }}
              >
                {selTone === 'err'
                  ? 'Action Needed'
                  : selTone === 'warn'
                    ? 'In Progress'
                    : 'Bank-Ready'}
              </span>
            </div>

            {/* Segmented Route Progress */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-mono text-white/70">
                <span>{origin.code}</span>
                <span>{selPct}% Ready</span>
                <span>{dest.code}</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${selPct}%`,
                    backgroundColor:
                      selTone === 'err'
                        ? '#DD5555'
                        : selTone === 'warn'
                          ? '#EFC352'
                          : '#41B784',
                  }}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-[10px] font-mono text-white/80 pt-0.5">
              <div className="rounded-lg bg-white/8 border border-white/10 px-2 py-1.5">
                <div className="text-white/50">Docs</div>
                <div className="font-bold text-white">
                  {selected.docs_confirmed}/{selected.docs_total}
                </div>
              </div>
              <div className="rounded-lg bg-white/8 border border-white/10 px-2 py-1.5">
                <div className="text-white/50">Cut-off</div>
                <div className="font-bold text-white">
                  {dLeft === null ? 'TBD' : dLeft < 0 ? `${Math.abs(dLeft)}d late` : `${dLeft}d`}
                </div>
              </div>
              <div className="rounded-lg bg-white/8 border border-white/10 px-2 py-1.5">
                <div className="text-white/50">LC</div>
                <div className="font-bold text-[#D2E3AA] truncate">
                  {selected.lc_number ? selected.lc_number.slice(-6) : 'None'}
                </div>
              </div>
            </div>

            {/* Live Signal Alert Line */}
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/12 text-[11px]">
              {selected.open_errors > 0 ? (
                <span className="inline-flex items-center gap-1.5 text-[#ff8f8f] font-semibold">
                  <AlertOctagon className="w-3.5 h-3.5 shrink-0" />
                  <span>{selected.open_errors} open error{selected.open_errors > 1 ? 's' : ''}</span>
                </span>
              ) : selected.open_warnings > 0 ? (
                <span className="inline-flex items-center gap-1.5 text-[#EFC352] font-semibold">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{selected.open_warnings} warning{selected.open_warnings > 1 ? 's' : ''}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[#41B784] font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>All 28 rules clear</span>
                </span>
              )}

              <Link
                href={reportHref}
                className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#D2E3AA] hover:underline"
              >
                <Printer className="w-3 h-3" />
                <span>Bank Pack</span>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Telemetry Strip (Compliance Signal Spectrum + Tick-Mark Readiness Schedule) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 sm:p-5 bg-[#04181a] border-t border-white/10">
        {/* Left: Compliance Signal Spectrum (matching Image 3 bottom-left dot matrix) */}
        <div className="lg:col-span-5 rounded-2xl bg-white/[0.04] border border-white/10 p-4 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-medium text-white/70">Compliance Signal Health</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-bold font-mono text-white tabular-nums">
                  {aggregate.cleanPct}%
                </span>
                <span className="text-[11px] text-[#41B784] font-medium">Clear Rate</span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 text-[10px] font-mono text-white/70">
              <span className="inline-flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#41B784]" />
                {aggregate.clearCount} Clear
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#EFC352]" />
                {aggregate.warnCount} Review
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#DD5555]" />
                {aggregate.errCount} Err
              </span>
            </div>
          </div>

          {/* Glowing vertical dot telemetry bars */}
          <div className="h-20 flex items-end justify-between gap-1.5 px-1" aria-hidden="true">
            {dotColumns.map((col, idx) => {
              const color =
                col.tone === 'err'
                  ? '#DD5555'
                  : col.tone === 'warn'
                    ? '#EFC352'
                    : '#41B784';
              return (
                <div key={idx} className="flex flex-col-reverse items-center gap-1 flex-1">
                  {Array.from({ length: col.dots }).map((_, dIdx) => (
                    <span
                      key={dIdx}
                      className="w-1.5 h-1.5 rounded-full"
                      style={{
                        backgroundColor: color,
                        opacity: 0.35 + (dIdx / col.dots) * 0.65,
                      }}
                    />
                  ))}
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between text-[10px] font-mono text-white/55 border-t border-white/10 pt-2.5">
            <span className="inline-flex items-center gap-1">
              <FileCheck2 className="w-3 h-3 text-[#D2E3AA]" />
              <span>R01–R28 Deterministic Engine</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Landmark className="w-3 h-3 text-[#41B784]" />
              <span>BondIQ Synced</span>
            </span>
          </div>
        </div>

        {/* Right: Delivery & Readiness Schedule with Vertical Tick-Mark Progress Bars */}
        <div className="lg:col-span-7 rounded-2xl bg-white/[0.04] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-medium text-white/70">Shipment Readiness Schedule</div>
              <div className="text-[11px] text-white/50 mt-0.5">
                Click any row to inspect its container deck telemetry above
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-md bg-white/8 border border-white/12 font-mono text-[11px] text-[#D2E3AA]">
              {shipments.length} tracked
            </span>
          </div>

          <div className="space-y-1.5">
            {shipments.slice(0, 4).map((s) => {
              const o = resolvePortPoint(s.port_of_loading, true);
              const d = resolvePortPoint(s.port_of_discharge, false);
              const dl = daysUntilDhaka(s.planned_ship_date);
              const pct = readinessPercent(s);
              const tone: 'err' | 'warn' | 'ok' =
                s.open_errors > 0
                  ? 'err'
                  : s.open_warnings > 0 || s.docs_confirmed < s.docs_total
                    ? 'warn'
                    : 'ok';
              const isRowActive = s.id === selected.id;

              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveId(s.id)}
                  className={`w-full rounded-xl px-3 py-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 text-left transition-colors ${
                    isRowActive
                      ? 'bg-[#165144]/55 border border-[#41B784]/50'
                      : 'bg-white/[0.02] hover:bg-white/[0.06] border border-transparent'
                  }`}
                >
                  <div className="min-w-[115px]">
                    <div className="font-mono text-xs font-bold text-white truncate">
                      {s.reference}
                    </div>
                    <div className="text-[10px] font-mono text-white/60">
                      {o.code} → {d.code}
                    </div>
                  </div>

                  <div className="hidden sm:flex flex-1 justify-center">
                    <TickProgressBar percent={pct} tone={tone} ticks={26} />
                  </div>

                  <div className="inline-flex items-center gap-1.5 font-mono text-[11px] shrink-0">
                    <Clock
                      className="w-3 h-3"
                      style={{
                        color:
                          tone === 'err' ? '#DD5555' : tone === 'warn' ? '#EFC352' : '#41B784',
                      }}
                    />
                    <span className="text-white/90">
                      {dl === null
                        ? 'TBD'
                        : dl < 0
                          ? `${Math.abs(dl)}d late`
                          : dl === 0
                            ? 'Today'
                            : `${dl}d left`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
