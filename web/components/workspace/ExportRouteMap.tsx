'use client';

import React, { useId, useMemo, useState } from 'react';
import { geoGraticule10, geoInterpolate, geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import worldAtlas from 'world-atlas/countries-110m.json';
import { Anchor, Compass, Minus, Plus, RotateCcw, Ship, X } from 'lucide-react';
import type { ShipmentStatus } from '@/lib/documents/constants';
import { useLanguage } from '@/components/domain/LanguageContext';
import {
  buildMaritimeCorridor,
  formatCoordinates,
  resolveWorldPort,
  WORLD_PORTS,
  type PortRegion,
  type WorldPort,
} from '@/lib/ports';

export interface PortPoint {
  code: string;
  locode: string;
  label: string;
  lon: number;
  lat: number;
}

const MAP_W = 960;
const MAP_H = 440;

export function resolvePortPoint(raw: string | null | undefined, isOrigin: boolean): PortPoint {
  const port = resolveWorldPort(raw, isOrigin);
  return {
    code: port.code,
    locode: port.locode,
    label: `${port.city}, ${port.country}`,
    lon: port.lon,
    lat: port.lat,
  };
}

function progressForStatus(status: ShipmentStatus): number {
  switch (status) {
    case 'draft':
      return 0.16;
    case 'in_progress':
      return 0.44;
    case 'ready_to_ship':
      return 0.68;
    case 'shipped':
      return 0.84;
    case 'closed':
      return 1;
    default:
      return 0.42;
  }
}

// Precompute Natural Earth 1:110m countries (excluding Antarctica id=010) once at module load
const topology = worldAtlas as unknown as Topology<{ countries: GeometryCollection }>;
const allCountries = feature(topology, topology.objects.countries);
const TRADE_COUNTRIES = {
  type: 'FeatureCollection' as const,
  features: allCountries.features.filter((f) => String(f.id) !== '010'),
};

const BASE_PROJECTION = geoNaturalEarth1().fitExtent(
  [
    [16, 18],
    [MAP_W - 16, MAP_H - 18],
  ],
  TRADE_COUNTRIES
);

const PATH_GEN = geoPath(BASE_PROJECTION);
const GRATICULE_PATH = PATH_GEN(geoGraticule10()) ?? '';
const COUNTRY_PATHS = TRADE_COUNTRIES.features.map((f, i) => ({
  id: String(f.id ?? i),
  d: PATH_GEN(f) ?? '',
}));

// Precompute exact projected canvas positions for every port in WORLD_PORTS
const PROJECTED_PORTS = WORLD_PORTS.map((port) => {
  const xy = BASE_PROJECTION([port.lon, port.lat]);
  return {
    port,
    x: xy ? xy[0] : 0,
    y: xy ? xy[1] : 0,
    valid: Boolean(xy),
  };
}).filter((p) => p.valid);

/** Smoothly sample multi-waypoint maritime sea-lane legs via spherical geoInterpolate */
function sampleSeaLane(waypoints: [number, number][]): [number, number][] {
  const sampled: [number, number][] = [];
  for (let leg = 0; leg < waypoints.length - 1; leg += 1) {
    const a = waypoints[leg];
    const b = waypoints[leg + 1];
    const interp = geoInterpolate(a, b);
    const legSteps = 12;
    for (let s = 0; s <= legSteps; s += 1) {
      if (leg > 0 && s === 0) continue;
      const p = BASE_PROJECTION(interp(s / legSteps));
      if (p) sampled.push(p);
    }
  }
  return sampled;
}

export default function ExportRouteMap({
  portOfLoading,
  portOfDischarge,
  status = 'in_progress',
  openErrors = 0,
  reference = 'CORRIDOR',
  daysLeft = null,
  embedded = false,
  compact = false,
  regionFilter = 'All',
  highlightedLocodes = [],
  selectedPortLocode,
  onSelectPort,
  showBuiltInPortCard = true,
  heightClass,
}: {
  portOfLoading: string | null;
  portOfDischarge: string | null;
  status?: ShipmentStatus;
  openErrors?: number;
  reference?: string;
  daysLeft?: number | null;
  embedded?: boolean;
  compact?: boolean;
  /** Filter visible world port pins by region */
  regionFilter?: PortRegion | 'All';
  /** Extra UN/LOCODE ports linked to active company shipments */
  highlightedLocodes?: string[];
  /** Optional controlled selected port UN/LOCODE */
  selectedPortLocode?: string | null;
  /** Optional callback when user clicks any world port dot on the map */
  onSelectPort?: (port: WorldPort) => void;
  /** Whether to show the floating inline port intelligence card when a port is clicked */
  showBuiltInPortCard?: boolean;
  heightClass?: string;
}) {
  const { t, tn } = useLanguage();
  const uid = useId().replace(/:/g, '');
  const [zoom, setZoom] = useState<number>(1);
  const [hoveredPort, setHoveredPort] = useState<WorldPort | null>(null);
  const [internalPort, setInternalPort] = useState<WorldPort | null>(null);

  const origin = useMemo(() => resolveWorldPort(portOfLoading, true), [portOfLoading]);
  const dest = useMemo(() => resolveWorldPort(portOfDischarge, false), [portOfDischarge]);

  const highlightedSet = useMemo(
    () => new Set(highlightedLocodes.map((l) => l.toUpperCase())),
    [highlightedLocodes]
  );

  const inspectedPort = useMemo(() => {
    if (selectedPortLocode) {
      return WORLD_PORTS.find((p) => p.locode === selectedPortLocode) ?? null;
    }
    return internalPort;
  }, [selectedPortLocode, internalPort]);

  const routeData = useMemo(() => {
    const corridor = buildMaritimeCorridor(origin, dest);
    const pts = sampleSeaLane(corridor.waypoints);
    const oXY = BASE_PROJECTION([origin.lon, origin.lat]) ?? [660, 210];
    const dXY = BASE_PROJECTION([dest.lon, dest.lat]) ?? [490, 120];

    const fullPath = pts
      .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
      .join(' ');

    const t = progressForStatus(status);
    const markerIdx = Math.min(pts.length - 1, Math.max(1, Math.round(t * (pts.length - 1))));
    const completedPath = pts
      .slice(0, markerIdx + 1)
      .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
      .join(' ');

    const markerXY = pts[markerIdx] ?? oXY;
    const prevXY = pts[Math.max(0, markerIdx - 1)] ?? oXY;
    const headingDeg =
      (Math.atan2(markerXY[1] - prevXY[1], markerXY[0] - prevXY[0]) * 180) / Math.PI;

    const focusX = inspectedPort
      ? (BASE_PROJECTION([inspectedPort.lon, inspectedPort.lat])?.[0] ?? (oXY[0] + dXY[0]) / 2)
      : (oXY[0] + dXY[0]) / 2;
    const focusY = inspectedPort
      ? (BASE_PROJECTION([inspectedPort.lon, inspectedPort.lat])?.[1] ?? (oXY[1] + dXY[1]) / 2)
      : (oXY[1] + dXY[1]) / 2;

    return {
      corridor,
      oXY,
      dXY,
      markerXY,
      headingDeg,
      fullPath,
      completedPath,
      focusX,
      focusY,
    };
  }, [origin, dest, status, inspectedPort]);

  const visiblePorts = useMemo(
    () =>
      PROJECTED_PORTS.filter(
        ({ port }) => regionFilter === 'All' || port.region === regionFilter
      ),
    [regionFilter]
  );

  const routeColor =
    openErrors > 0
      ? '#DD5555'
      : status === 'ready_to_ship' || status === 'shipped'
        ? '#41B784'
        : '#EFC352';

  const statusPill =
    openErrors > 0
      ? tn('map.errors', openErrors)
      : status === 'ready_to_ship'
        ? t('map.bank_ready')
        : status === 'shipped'
          ? t('map.in_transit')
          : daysLeft !== null
            ? daysLeft < 0
              ? t('map.days_late', { days: Math.abs(daysLeft) })
              : t('map.days_to_cutoff', { days: daysLeft })
            : t('map.active_corridor');

  const tx = MAP_W / 2 - routeData.focusX * zoom;
  const ty = MAP_H / 2 - routeData.focusY * zoom;
  const mapTransform =
    zoom > 1 ? `translate(${tx.toFixed(1)}, ${ty.toFixed(1)}) scale(${zoom})` : undefined;

  const toScreen = ([x, y]: [number, number]): [number, number] =>
    zoom > 1 ? [x * zoom + tx, y * zoom + ty] : [x, y];

  const [oScreenX, oScreenY] = toScreen(routeData.oXY);
  const [dScreenX, dScreenY] = toScreen(routeData.dXY);
  const [mScreenX, mScreenY] = toScreen(routeData.markerXY);

  const originPctX = Math.min(84, Math.max(16, (oScreenX / MAP_W) * 100));
  const originPctY = Math.min(86, Math.max(20, (oScreenY / MAP_H) * 100));
  const destPctX = Math.min(84, Math.max(16, (dScreenX / MAP_W) * 100));
  const destPctY = Math.min(80, Math.max(18, (dScreenY / MAP_H) * 100));
  const markerPctX = Math.min(80, Math.max(20, (mScreenX / MAP_W) * 100));
  const markerPctY = Math.min(72, Math.max(16, (mScreenY / MAP_H) * 100));

  function handlePortClick(port: WorldPort) {
    setInternalPort(port);
    onSelectPort?.(port);
  }

  return (
    <div
      className={`dark-stage relative bg-[#0b0f13] dark:bg-[#0d1014] overflow-hidden select-none ${
        embedded ? '' : 'rounded-2xl border border-line'
      }`}
    >
      {/* Top overlay strip */}
      <div className="relative z-20 px-3.5 pt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.08] border border-white/15 text-white font-mono text-[11px] backdrop-blur-md">
            <Ship className="w-3.5 h-3.5 text-[#D2E3AA] shrink-0" />
            <span className="truncate">
              {reference} · {origin.locode} → {dest.locode}
            </span>
          </span>
          {!compact && (
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.05] border border-white/10 text-white/70 font-mono text-[10px]">
              <Compass className="w-3 h-3 text-[#41B784]" />
              <span>
                {routeData.corridor.seaDistanceNm.toLocaleString()} nm ({routeData.corridor.seaDistanceKm.toLocaleString()} km) · {t('map.world_ports', { count: visiblePorts.length })}
              </span>
            </span>
          )}
        </div>

        <span
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border backdrop-blur-md shrink-0"
          style={{
            backgroundColor: `${routeColor}22`,
            borderColor: `${routeColor}55`,
            color: routeColor === '#EFC352' ? '#FDE68A' : '#FFFFFF',
          }}
        >
          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: routeColor }} />
          <span>
            {compact && openErrors > 0
              ? `${openErrors} Error${openErrors > 1 ? 's' : ''}`
              : statusPill}
          </span>
        </span>
      </div>

      {/* Authentic Natural Earth Cartographic World Map Stage with ALL World Ports */}
      <div
        className={`relative w-full ${
          heightClass ?? (compact ? 'h-[250px] sm:h-[290px]' : 'h-[280px] sm:h-[360px]')
        }`}
      >
        <svg
          viewBox={`0 0 ${MAP_W} ${MAP_H}`}
          preserveAspectRatio="xMidYMid meet"
          className="w-full h-full relative z-10"
          role="img"
          aria-label={t('map.aria', { from: origin.name, to: dest.name, count: visiblePorts.length })}
        >
          <defs>
            <pattern
              id={`landDots-${uid}`}
              width="5"
              height="5"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="1.6" cy="1.6" r="0.85" fill="rgba(255, 255, 255, 0.25)" />
            </pattern>

            <linearGradient id={`routeArc-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#D2E3AA" stopOpacity="0.95" />
              <stop offset="50%" stopColor={routeColor} stopOpacity="1" />
              <stop offset="100%" stopColor="#41B784" stopOpacity="0.95" />
            </linearGradient>

            <radialGradient id={`originGlow-${uid}`}>
              <stop offset="0%" stopColor="#D2E3AA" stopOpacity="0.55" />
              <stop offset="50%" stopColor="#D2E3AA" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#D2E3AA" stopOpacity="0" />
            </radialGradient>

            <radialGradient id={`destGlow-${uid}`}>
              <stop offset="0%" stopColor="#41B784" stopOpacity="0.58" />
              <stop offset="50%" stopColor="#41B784" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#41B784" stopOpacity="0" />
            </radialGradient>

            <filter id={`softGlow-${uid}`} x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur stdDeviation="3.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <g transform={mapTransform} className="transition-transform duration-300 ease-out">
            {/* True Geographic Graticule */}
            <path
              d={GRATICULE_PATH}
              fill="none"
              stroke="rgba(255, 255, 255, 0.04)"
              strokeWidth={0.6 / zoom}
            />

            {/* Authentic Natural Earth 1:110m Country Coastlines + Dotted Radar Texture */}
            <g>
              {COUNTRY_PATHS.map((country) => (
                <g key={country.id}>
                  <path
                    d={country.d}
                    fill="rgba(255, 255, 255, 0.06)"
                    stroke="rgba(255, 255, 255, 0.15)"
                    strokeWidth={0.55 / zoom}
                    strokeLinejoin="round"
                  />
                  <path d={country.d} fill={`url(#landDots-${uid})`} />
                </g>
              ))}
            </g>

            {/* All 60+ Global Maritime Ports (Interactive Clickable Nodes) */}
            <g>
              {visiblePorts.map(({ port, x, y }) => {
                const isOriginOrDest =
                  port.locode === origin.locode || port.locode === dest.locode;
                const isSelected = inspectedPort?.locode === port.locode;
                const isHovered = hoveredPort?.locode === port.locode;
                const isActiveShipmentPort = highlightedSet.has(port.locode);
                const isBdOrigin = port.countryCode === 'BD';
                const isHub = port.kind === 'Transshipment Hub' || port.kind === 'Deep-Sea Hub';

                const fillColor = isSelected
                  ? '#FFFFFF'
                  : isActiveShipmentPort
                    ? '#41B784'
                    : isBdOrigin
                      ? '#D2E3AA'
                      : isHub
                        ? '#7DD3FC'
                        : 'rgba(255,255,255,0.68)';

                const dotRadius = isSelected
                  ? 4.6 / zoom
                  : isHovered
                    ? 3.8 / zoom
                    : isActiveShipmentPort || isBdOrigin
                      ? 2.8 / zoom
                      : isHub
                        ? 2.2 / zoom
                        : 1.7 / zoom;

                return (
                  <g
                    key={port.locode}
                    onClick={() => handlePortClick(port)}
                    onMouseEnter={() => setHoveredPort(port)}
                    onMouseLeave={() => setHoveredPort(null)}
                    className="cursor-pointer"
                  >
                    {/* Generous invisible hit area for effortless clicking */}
                    <circle cx={x} cy={y} r={8 / zoom} fill="transparent" />
                    {(isSelected || isHovered || isActiveShipmentPort) && (
                      <circle
                        cx={x}
                        cy={y}
                        r={(isSelected ? 9 : 6.5) / zoom}
                        fill={fillColor}
                        fillOpacity={isSelected ? 0.28 : 0.16}
                      />
                    )}
                    {!isOriginOrDest && (
                      <circle
                        cx={x}
                        cy={y}
                        r={dotRadius}
                        fill={fillColor}
                        stroke={isSelected ? '#165144' : 'none'}
                        strokeWidth={isSelected ? 1.2 / zoom : 0}
                      />
                    )}
                  </g>
                );
              })}
            </g>

            {/* Soft atmospheric port halos for active route */}
            <circle cx={routeData.oXY[0]} cy={routeData.oXY[1]} r={28 / zoom} fill={`url(#originGlow-${uid})`} />
            <circle cx={routeData.dXY[0]} cy={routeData.dXY[1]} r={28 / zoom} fill={`url(#destGlow-${uid})`} />

            {/* Full dashed maritime sea-lane corridor */}
            <path
              d={routeData.fullPath}
              fill="none"
              stroke="rgba(255,255,255,0.26)"
              strokeWidth={1.6 / zoom}
              strokeDasharray={`${4 / zoom} ${4 / zoom}`}
            />

            {/* Active illuminated maritime progress lane */}
            <path
              d={routeData.completedPath}
              fill="none"
              stroke={`url(#routeArc-${uid})`}
              strokeWidth={2.5 / zoom}
              strokeLinecap="round"
            />

            {/* Origin beacon */}
            <g
              onClick={() => handlePortClick(origin)}
              className="cursor-pointer"
              filter={`url(#softGlow-${uid})`}
            >
              <circle cx={routeData.oXY[0]} cy={routeData.oXY[1]} r={8.5 / zoom} fill="#D2E3AA" fillOpacity="0.22" />
              <circle
                cx={routeData.oXY[0]}
                cy={routeData.oXY[1]}
                r={4 / zoom}
                fill="#D2E3AA"
                stroke="#165144"
                strokeWidth={1.4 / zoom}
              />
            </g>

            {/* Destination beacon */}
            <g
              onClick={() => handlePortClick(dest)}
              className="cursor-pointer"
              filter={`url(#softGlow-${uid})`}
            >
              <circle cx={routeData.dXY[0]} cy={routeData.dXY[1]} r={8.5 / zoom} fill="#41B784" fillOpacity="0.24" />
              <circle
                cx={routeData.dXY[0]}
                cy={routeData.dXY[1]}
                r={4 / zoom}
                fill="#41B784"
                stroke="#ffffff"
                strokeWidth={1.4 / zoom}
              />
            </g>

            {/* Oriented Live Ocean Vessel Marker */}
            <g
              transform={`translate(${routeData.markerXY[0]}, ${routeData.markerXY[1]})`}
              filter={`url(#softGlow-${uid})`}
            >
              <circle r={10.5 / zoom} fill={routeColor} fillOpacity="0.26" />
              <g transform={`rotate(${routeData.headingDeg.toFixed(2)}) scale(${1 / zoom})`}>
                <path
                  d="M7,0 L-5,-4.5 L-2.5,0 L-5,4.5 Z"
                  fill={routeColor}
                  stroke="#ffffff"
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
              </g>
            </g>
          </g>
        </svg>

        {/* Lightweight Hover Port Tooltip (bottom-left) */}
        {hoveredPort && !inspectedPort && (
          <div className="hidden sm:flex absolute left-3.5 bottom-3 z-20 items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[#12171d]/95 border border-white/18 text-[11px] text-white backdrop-blur-md shadow-xl pointer-events-none">
            <Anchor className="w-3.5 h-3.5 text-[#D2E3AA] shrink-0" />
            <div>
              <div className="font-semibold leading-tight">
                {hoveredPort.name}{' '}
                <span className="font-mono text-[#41B784]">{hoveredPort.locode}</span>
              </div>
              <div className="text-[10px] text-white/65 font-mono">
                {hoveredPort.country} · {formatCoordinates(hoveredPort.lat, hoveredPort.lon)} ·{' '}
                {hoveredPort.transitFromCgp}
              </div>
            </div>
          </div>
        )}

        {/* Click-to-Inspect Floating Port Intelligence Popover (built-in mode) */}
        {showBuiltInPortCard && inspectedPort && (
          <div className="absolute left-3.5 bottom-3 z-30 w-[270px] sm:w-[300px] rounded-2xl bg-[#0e151a]/95 border border-white/20 p-3.5 text-white backdrop-blur-xl shadow-2xl space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-[#165144] text-[#D2E3AA]">
                    {inspectedPort.locode}
                  </span>
                  <span className="text-[10px] font-medium text-white/60 truncate">
                    {inspectedPort.region}
                  </span>
                </div>
                <div className="text-xs font-bold text-white mt-1 truncate">
                  {inspectedPort.name}
                </div>
                <div className="text-[11px] text-white/65">
                  {inspectedPort.city}, {inspectedPort.country}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInternalPort(null)}
                aria-label={t('map.close_info')}
                className="p-1 rounded-lg text-white/60 hover:text-white hover:bg-white/10"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono">
              <div className="rounded-lg bg-white/[0.06] border border-white/10 px-2 py-1.5">
                <div className="text-white/50">{t('map.coords')}</div>
                <div className="text-white font-semibold">
                  {formatCoordinates(inspectedPort.lat, inspectedPort.lon)}
                </div>
              </div>
              <div className="rounded-lg bg-white/[0.06] border border-white/10 px-2 py-1.5">
                <div className="text-white/50">{t('map.from_cgp')}</div>
                <div className="text-[#41B784] font-semibold truncate">
                  {inspectedPort.transitFromCgp}
                </div>
              </div>
              <div className="rounded-lg bg-white/[0.06] border border-white/10 px-2 py-1.5">
                <div className="text-white/50">{t('map.max_draft')}</div>
                <div className="text-white font-semibold">
                  {inspectedPort.maxDraftM > 0 ? `${inspectedPort.maxDraftM} m` : 'ICD / Air'}
                </div>
              </div>
              <div className="rounded-lg bg-white/[0.06] border border-white/10 px-2 py-1.5">
                <div className="text-white/50">{t('map.scale')}</div>
                <div className="text-white font-semibold truncate">
                  {inspectedPort.throughputTier}
                </div>
              </div>
            </div>

            <p className="text-[11px] text-white/75 leading-relaxed">{inspectedPort.notes}</p>
          </div>
        )}

        {/* Pinned Floating Map Callout Pills (Desktop) */}
        {!inspectedPort && (
          <>
            <div
              style={{ left: `${markerPctX}%`, top: `${Math.max(10, markerPctY - 8)}%` }}
              className="hidden sm:inline-flex absolute z-20 -translate-x-1/2 -translate-y-full items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#151a20]/92 border border-white/18 text-[11px] text-white backdrop-blur-md shadow-lg whitespace-nowrap pointer-events-none transition-all duration-300"
            >
              <span className="text-white/55">{t('map.sea_lane')}</span>
              <span className="font-semibold text-[#D2E3AA]">
                {routeData.corridor.corridorName}
              </span>
            </div>

            <div
              style={{ left: `${originPctX}%`, top: `${Math.min(86, originPctY + 8)}%` }}
              className="hidden sm:inline-flex absolute z-20 -translate-x-1/2 items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#151a20]/92 border border-white/18 text-[11px] text-white backdrop-blur-md shadow-lg whitespace-nowrap pointer-events-none transition-all duration-300"
            >
              <span className="text-white/55">{t('map.from')}</span>
              <span className="font-semibold">{origin.city}</span>
              <span className="font-mono text-[#D2E3AA]">{origin.code}</span>
            </div>

            <div
              style={{ left: `${destPctX}%`, top: `${Math.min(82, destPctY - 7)}%` }}
              className="hidden sm:inline-flex absolute z-20 -translate-x-1/2 -translate-y-full items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#151a20]/92 border border-white/18 text-[11px] text-white backdrop-blur-md shadow-lg whitespace-nowrap pointer-events-none transition-all duration-300"
            >
              <span className="text-white/55">{t('map.dest')}</span>
              <span className="font-semibold">{dest.city}</span>
              <span className="font-mono text-[#41B784]">{dest.code}</span>
            </div>
          </>
        )}

        {/* Interactive Zoom Controls (+ / - / Reset) */}
        <div className="absolute right-3 bottom-3 z-20 flex flex-col gap-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.6, Math.round((z + 0.4) * 10) / 10))}
            aria-label={t('map.zoom_in')}
            title={t('map.zoom_in')}
            className="w-7 h-7 rounded-lg bg-[#151a20]/90 hover:bg-[#1f262e] border border-white/15 text-white/85 hover:text-white flex items-center justify-center transition-colors backdrop-blur-md"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, Math.round((z - 0.4) * 10) / 10))}
            aria-label={t('map.zoom_out')}
            title={t('map.zoom_out')}
            className="w-7 h-7 rounded-lg bg-[#151a20]/90 hover:bg-[#1f262e] border border-white/15 text-white/85 hover:text-white flex items-center justify-center transition-colors backdrop-blur-md"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          {zoom > 1 && (
            <button
              type="button"
              onClick={() => setZoom(1)}
              aria-label={t('map.zoom_reset')}
              title={t('map.zoom_reset')}
              className="w-7 h-7 rounded-lg bg-[#151a20]/90 hover:bg-[#1f262e] border border-white/15 text-[#D2E3AA] flex items-center justify-center transition-colors backdrop-blur-md"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Bottom Legend Bar (Desktop non-compact) */}
      {!compact && (
        <div className="hidden sm:flex relative z-20 px-4 py-2 border-t border-white/10 bg-black/25 items-center justify-between gap-3 text-[10px] font-mono text-white/60">
          <div className="flex items-center gap-3.5 whitespace-nowrap">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#D2E3AA]" />
              {t('map.bd_origin')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#7DD3FC]" />
              {t('map.global_hub')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#41B784]" />
              {t('map.active_port')}
            </span>
          </div>
          <span className="truncate">{t('map.click_hint')}</span>
        </div>
      )}

      {/* Mobile Compact Route Footer (< sm) */}
      <div className="sm:hidden relative z-20 px-4 pb-3 flex items-center justify-between gap-2 text-[11px]">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-white">
          <span className="text-white/60">{t('map.from')}</span>
          <span className="font-semibold">{origin.code}</span>
        </div>
        <span className="font-mono text-[10px] text-white/65">
          {routeData.corridor.seaDistanceNm.toLocaleString()} nm
        </span>
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-white">
          <span className="text-white/60">{t('map.dest')}</span>
          <span className="font-semibold">{dest.code}</span>
        </div>
      </div>
    </div>
  );
}
