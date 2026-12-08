'use client';

import React, { useId, useMemo, useState } from 'react';
import { geoGraticule10, geoInterpolate, geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import worldAtlas from 'world-atlas/countries-110m.json';
import { Minus, Plus, RotateCcw, Ship } from 'lucide-react';
import type { ShipmentStatus } from '@/lib/documents/constants';

export interface PortPoint {
  code: string;
  label: string;
  lon: number;
  lat: number;
}

const MAP_W = 960;
const MAP_H = 440;

interface PortSeed {
  match: RegExp;
  code: string;
  label: string;
  lon: number;
  lat: number;
}

const KNOWN_PORTS: PortSeed[] = [
  { match: /chattogram|chittagong|ctg|cgp/i, code: 'CGP', label: 'Chattogram, Bangladesh', lon: 91.83, lat: 22.33 },
  { match: /mongla|mgl/i, code: 'MGL', label: 'Mongla, Bangladesh', lon: 89.6, lat: 22.47 },
  { match: /dhaka|dac|benapole/i, code: 'DAC', label: 'Dhaka, Bangladesh', lon: 90.41, lat: 23.81 },
  { match: /hamburg|ham/i, code: 'HAM', label: 'Hamburg, Germany', lon: 9.99, lat: 53.55 },
  { match: /rotterdam|rtm|netherlands/i, code: 'RTM', label: 'Rotterdam, Netherlands', lon: 4.48, lat: 51.92 },
  { match: /antwerp|anr|belgium/i, code: 'ANR', label: 'Antwerp, Belgium', lon: 4.4, lat: 51.22 },
  { match: /felixstowe|london|uk|fxt|lhr/i, code: 'FXT', label: 'London / Felixstowe, UK', lon: 1.35, lat: 51.96 },
  { match: /barcelona|valencia|spain|bcn/i, code: 'BCN', label: 'Barcelona, Spain', lon: 2.17, lat: 41.38 },
  { match: /le havre|paris|france|cdg/i, code: 'LEH', label: 'Le Havre, France', lon: 0.11, lat: 49.49 },
  { match: /genoa|italy|goa/i, code: 'GOA', label: 'Genoa, Italy', lon: 8.93, lat: 44.41 },
  { match: /los angeles|long beach|lax/i, code: 'LAX', label: 'Los Angeles, USA', lon: -118.24, lat: 33.74 },
  { match: /new york|newark|savannah|usa|nyc/i, code: 'NYC', label: 'New York, USA', lon: -74.01, lat: 40.71 },
  { match: /dubai|jebel ali|uae|dxb/i, code: 'DXB', label: 'Dubai, UAE', lon: 55.27, lat: 25.2 },
  { match: /singapore|sin/i, code: 'SIN', label: 'Singapore, SG', lon: 103.82, lat: 1.35 },
  { match: /tokyo|osaka|japan|tyo/i, code: 'TYO', label: 'Tokyo, Japan', lon: 139.69, lat: 35.69 },
  { match: /sydney|melbourne|australia|syd/i, code: 'SYD', label: 'Sydney, Australia', lon: 151.21, lat: -33.87 },
  { match: /toronto|montreal|vancouver|canada/i, code: 'YVR', label: 'Vancouver, Canada', lon: -123.12, lat: 49.28 },
];

export function resolvePortPoint(raw: string | null | undefined, isOrigin: boolean): PortPoint {
  const clean = (raw ?? '').trim();
  if (clean) {
    for (const entry of KNOWN_PORTS) {
      if (entry.match.test(clean)) {
        return { code: entry.code, label: clean, lon: entry.lon, lat: entry.lat };
      }
    }
    const fallbackCode =
      clean
        .replace(/[^A-Za-z]/g, '')
        .slice(0, 3)
        .toUpperCase() || (isOrigin ? 'CGP' : 'DST');
    return isOrigin
      ? { code: fallbackCode, label: clean, lon: 91.83, lat: 22.33 }
      : { code: fallbackCode, label: clean, lon: 9.99, lat: 53.55 };
  }
  return isOrigin
    ? { code: 'CGP', label: 'Chattogram, Bangladesh', lon: 91.83, lat: 22.33 }
    : { code: 'HAM', label: 'Hamburg, Germany', lon: 9.99, lat: 53.55 };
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

/** Great-circle Haversine distance in km */
function haversineKm(a: [number, number], b: [number, number]): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]);
  const dLon = toRad(b[0] - a[0]);
  const lat1 = toRad(a[1]);
  const lat2 = toRad(b[1]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return Math.round(6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h))));
}

const AMBIENT_HUBS: [number, number][] = [
  [-118.24, 33.74], // LAX
  [-74.01, 40.71],  // NYC
  [-46.63, -23.55], // Santos/SP
  [1.35, 51.96],    // Felixstowe UK
  [9.99, 53.55],    // Hamburg
  [18.42, -33.92],  // Cape Town
  [55.27, 25.2],    // Dubai
  [91.83, 22.33],   // Chattogram
  [103.82, 1.35],   // Singapore
  [121.47, 31.23],  // Shanghai
  [139.69, 35.69],  // Tokyo
  [151.21, -33.87], // Sydney
];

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

export default function ExportRouteMap({
  portOfLoading,
  portOfDischarge,
  status,
  openErrors,
  reference,
  daysLeft,
  embedded = false,
  compact = false,
}: {
  portOfLoading: string | null;
  portOfDischarge: string | null;
  status: ShipmentStatus;
  openErrors: number;
  reference: string;
  daysLeft: number | null;
  embedded?: boolean;
  compact?: boolean;
}) {
  const uid = useId().replace(/:/g, '');
  const [zoom, setZoom] = useState<number>(1);

  const origin = resolvePortPoint(portOfLoading, true);
  const dest = resolvePortPoint(portOfDischarge, false);

  const routeData = useMemo(() => {
    const oCoord: [number, number] = [origin.lon, origin.lat];
    const dCoord: [number, number] = [dest.lon, dest.lat];
    const oXY = BASE_PROJECTION(oCoord) ?? [660, 210];
    const dXY = BASE_PROJECTION(dCoord) ?? [490, 120];

    const interp = geoInterpolate(oCoord, dCoord);
    const steps = 64;
    const pts: [number, number][] = [];
    for (let i = 0; i <= steps; i += 1) {
      const p = BASE_PROJECTION(interp(i / steps));
      if (p) pts.push(p);
    }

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

    const km = haversineKm(oCoord, dCoord);
    const midFocusX = (oXY[0] + dXY[0]) / 2;
    const midFocusY = (oXY[1] + dXY[1]) / 2;

    return {
      oXY,
      dXY,
      markerXY,
      headingDeg,
      fullPath,
      completedPath,
      km,
      midFocusX,
      midFocusY,
    };
  }, [origin.lon, origin.lat, dest.lon, dest.lat, status]);

  const routeColor =
    openErrors > 0
      ? '#DD5555'
      : status === 'ready_to_ship' || status === 'shipped'
        ? '#41B784'
        : '#EFC352';

  const statusPill =
    openErrors > 0
      ? `${openErrors} Error${openErrors > 1 ? 's' : ''} · Action Needed`
      : status === 'ready_to_ship'
        ? 'Bank-Ready · Cleared'
        : status === 'shipped'
          ? 'In Transit · Shipped'
          : daysLeft !== null
            ? `${daysLeft < 0 ? `${Math.abs(daysLeft)}d late` : `${daysLeft}d to cut-off`}`
            : 'Pre-Shipment Check';

  const transitLabel =
    dest.lon < -30
      ? 'Suez / Atlantic'
      : dest.lon < 35
        ? 'Suez / Europe Lane'
        : 'Asia-Pacific Lane';

  // Compute smooth SVG transform centered around active route midpoint when zoomed
  const tx = MAP_W / 2 - routeData.midFocusX * zoom;
  const ty = MAP_H / 2 - routeData.midFocusY * zoom;
  const mapTransform = zoom > 1 ? `translate(${tx.toFixed(1)}, ${ty.toFixed(1)}) scale(${zoom})` : undefined;

  // Compute callout positions accounting for current zoom
  const toScreen = ([x, y]: [number, number]): [number, number] =>
    zoom > 1 ? [x * zoom + tx, y * zoom + ty] : [x, y];

  const [oScreenX, oScreenY] = toScreen(routeData.oXY);
  const [dScreenX, dScreenY] = toScreen(routeData.dXY);
  const [mScreenX, mScreenY] = toScreen(routeData.markerXY);

  const originPctX = Math.min(82, Math.max(18, (oScreenX / MAP_W) * 100));
  const originPctY = Math.min(84, Math.max(22, (oScreenY / MAP_H) * 100));
  const destPctX = Math.min(82, Math.max(18, (dScreenX / MAP_W) * 100));
  const destPctY = Math.min(80, Math.max(22, (dScreenY / MAP_H) * 100));
  const markerPctX = Math.min(80, Math.max(20, (mScreenX / MAP_W) * 100));
  const markerPctY = Math.min(72, Math.max(18, (mScreenY / MAP_H) * 100));

  return (
    <div
      className={`relative bg-[#0c1014] dark:bg-[#0e1013] overflow-hidden select-none ${
        embedded ? '' : 'rounded-2xl border border-line'
      }`}
    >
      {/* Top overlay strip */}
      <div className="relative z-20 px-3.5 pt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.08] border border-white/15 text-white font-mono text-[11px] backdrop-blur-md">
            <Ship className="w-3.5 h-3.5 text-[#D2E3AA] shrink-0" />
            <span className="truncate">
              {reference} · {origin.code} → {dest.code}
            </span>
          </span>
          {!compact && (
            <span className="hidden sm:inline-flex items-center px-2 py-1 rounded-full bg-white/[0.05] border border-white/10 text-white/65 font-mono text-[10px]">
              {routeData.km.toLocaleString()} km geodesic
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
          <span>{compact && openErrors > 0 ? `${openErrors} Error${openErrors > 1 ? 's' : ''}` : statusPill}</span>
        </span>
      </div>

      {/* Authentic Natural Earth Cartographic World Map Stage */}
      <div className={`relative w-full ${compact ? 'h-[250px] sm:h-[290px]' : 'h-[270px] sm:h-[345px]'}`}>
        <svg
          viewBox={`0 0 ${MAP_W} ${MAP_H}`}
          preserveAspectRatio="xMidYMid meet"
          className="w-full h-full relative z-10"
          role="img"
          aria-label={`Global export route from ${origin.label} to ${dest.label}`}
        >
          <defs>
            <pattern
              id={`landDots-${uid}`}
              width="5"
              height="5"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="1.6" cy="1.6" r="0.85" fill="rgba(255, 255, 255, 0.28)" />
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
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <g transform={mapTransform} className="transition-transform duration-300 ease-out">
            {/* True Natural Earth Graticule */}
            <path
              d={GRATICULE_PATH}
              fill="none"
              stroke="rgba(255, 255, 255, 0.045)"
              strokeWidth={0.6 / zoom}
            />

            {/* Authentic Natural Earth 1:110m Country Coastlines + Dotted Radar Texture */}
            <g>
              {COUNTRY_PATHS.map((country) => (
                <g key={country.id}>
                  <path
                    d={country.d}
                    fill="rgba(255, 255, 255, 0.065)"
                    stroke="rgba(255, 255, 255, 0.16)"
                    strokeWidth={0.55 / zoom}
                    strokeLinejoin="round"
                  />
                  <path d={country.d} fill={`url(#landDots-${uid})`} />
                </g>
              ))}
            </g>

            {/* Ambient Global Maritime Hubs */}
            {AMBIENT_HUBS.map(([lon, lat], idx) => {
              const p = BASE_PROJECTION([lon, lat]);
              if (!p) return null;
              return (
                <g key={idx}>
                  <circle cx={p[0]} cy={p[1]} r={5.5 / zoom} fill="rgba(255,255,255,0.08)" />
                  <circle cx={p[0]} cy={p[1]} r={2 / zoom} fill="rgba(255,255,255,0.58)" />
                </g>
              );
            })}

            {/* Soft atmospheric port halos */}
            <circle cx={routeData.oXY[0]} cy={routeData.oXY[1]} r={32 / zoom} fill={`url(#originGlow-${uid})`} />
            <circle cx={routeData.dXY[0]} cy={routeData.dXY[1]} r={32 / zoom} fill={`url(#destGlow-${uid})`} />

            {/* Full dashed geodesic route corridor */}
            <path
              d={routeData.fullPath}
              fill="none"
              stroke="rgba(255,255,255,0.24)"
              strokeWidth={1.6 / zoom}
              strokeDasharray={`${4 / zoom} ${4 / zoom}`}
            />

            {/* Active illuminated geodesic progress arc */}
            <path
              d={routeData.completedPath}
              fill="none"
              stroke={`url(#routeArc-${uid})`}
              strokeWidth={2.5 / zoom}
              strokeLinecap="round"
            />

            {/* Origin beacon */}
            <g filter={`url(#softGlow-${uid})`}>
              <circle cx={routeData.oXY[0]} cy={routeData.oXY[1]} r={8.5 / zoom} fill="#D2E3AA" fillOpacity="0.22" />
              <circle
                cx={routeData.oXY[0]}
                cy={routeData.oXY[1]}
                r={3.8 / zoom}
                fill="#D2E3AA"
                stroke="#165144"
                strokeWidth={1.4 / zoom}
              />
            </g>

            {/* Destination beacon */}
            <g filter={`url(#softGlow-${uid})`}>
              <circle cx={routeData.dXY[0]} cy={routeData.dXY[1]} r={8.5 / zoom} fill="#41B784" fillOpacity="0.24" />
              <circle
                cx={routeData.dXY[0]}
                cy={routeData.dXY[1]}
                r={3.8 / zoom}
                fill="#41B784"
                stroke="#ffffff"
                strokeWidth={1.4 / zoom}
              />
            </g>

            {/* Oriented Live Transit Marker */}
            <g
              transform={`translate(${routeData.markerXY[0]}, ${routeData.markerXY[1]})`}
              filter={`url(#softGlow-${uid})`}
            >
              <circle r={11 / zoom} fill={routeColor} fillOpacity="0.26" />
              <g transform={`rotate(${routeData.headingDeg}) scale(${1 / zoom})`}>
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

        {/* Pinned Floating Map Callout Pills (Desktop) */}
        <div
          style={{ left: `${markerPctX}%`, top: `${Math.max(10, markerPctY - 9)}%` }}
          className="hidden sm:inline-flex absolute z-20 -translate-x-1/2 -translate-y-full items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#151a20]/92 border border-white/18 text-[11px] text-white backdrop-blur-md shadow-lg whitespace-nowrap pointer-events-none transition-all duration-300"
        >
          <span className="text-white/55">Corridor</span>
          <span className="font-semibold text-[#D2E3AA]">{transitLabel}</span>
        </div>

        <div
          style={{ left: `${originPctX}%`, top: `${Math.min(86, originPctY + 8)}%` }}
          className="hidden sm:inline-flex absolute z-20 -translate-x-1/2 items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#151a20]/92 border border-white/18 text-[11px] text-white backdrop-blur-md shadow-lg whitespace-nowrap pointer-events-none transition-all duration-300"
        >
          <span className="text-white/55">From</span>
          <span className="font-semibold">{origin.label.split(',')[0]}</span>
          <span className="font-mono text-[#D2E3AA]">{origin.code}</span>
        </div>

        <div
          style={{ left: `${destPctX}%`, top: `${Math.min(84, destPctY + 9)}%` }}
          className="hidden sm:inline-flex absolute z-20 -translate-x-1/2 items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#151a20]/92 border border-white/18 text-[11px] text-white backdrop-blur-md shadow-lg whitespace-nowrap pointer-events-none transition-all duration-300"
        >
          <span className="text-white/55">Dest</span>
          <span className="font-semibold">{dest.label.split(',')[0]}</span>
          <span className="font-mono text-[#41B784]">{dest.code}</span>
        </div>

        {/* Interactive Zoom Controls (+ / - / Reset) */}
        <div className="absolute right-3 bottom-3 z-20 flex flex-col gap-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.2, Math.round((z + 0.4) * 10) / 10))}
            aria-label="Zoom in map"
            title="Zoom in"
            className="w-7 h-7 rounded-lg bg-[#151a20]/90 hover:bg-[#1f262e] border border-white/15 text-white/85 hover:text-white flex items-center justify-center transition-colors backdrop-blur-md"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, Math.round((z - 0.4) * 10) / 10))}
            aria-label="Zoom out map"
            title="Zoom out"
            className="w-7 h-7 rounded-lg bg-[#151a20]/90 hover:bg-[#1f262e] border border-white/15 text-white/85 hover:text-white flex items-center justify-center transition-colors backdrop-blur-md"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          {zoom > 1 && (
            <button
              type="button"
              onClick={() => setZoom(1)}
              aria-label="Reset map zoom"
              title="Reset zoom"
              className="w-7 h-7 rounded-lg bg-[#151a20]/90 hover:bg-[#1f262e] border border-white/15 text-[#D2E3AA] flex items-center justify-center transition-colors backdrop-blur-md"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Mobile Compact Route Footer (< sm) */}
      <div className="sm:hidden relative z-20 px-4 pb-3 flex items-center justify-between gap-2 text-[11px]">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-white">
          <span className="text-white/60">From</span>
          <span className="font-semibold">{origin.code}</span>
        </div>
        <span className="font-mono text-[10px] text-white/60">{routeData.km.toLocaleString()} km</span>
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-white">
          <span className="text-white/60">Dest</span>
          <span className="font-semibold">{dest.code}</span>
        </div>
      </div>
    </div>
  );
}
