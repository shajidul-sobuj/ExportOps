'use client';

import React, { useId } from 'react';
import { Ship } from 'lucide-react';
import type { ShipmentStatus } from '@/lib/documents/constants';

export interface PortPoint {
  code: string;
  label: string;
  lon: number;
  lat: number;
  x: number;
  y: number;
}

const MAP_W = 960;
const MAP_H = 440;

/** Equirectangular-clamped projection tuned for global maritime trade latitudes (76°N to -56°S) */
function projectLonLat(lon: number, lat: number): [number, number] {
  const x = ((lon + 180) / 360) * MAP_W;
  const clampedLat = Math.max(-56, Math.min(76, lat));
  const y = ((76 - clampedLat) / (76 - -56)) * MAP_H;
  return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
}

function polyToPath(coords: [number, number][]): string {
  return (
    coords
      .map(([lon, lat], idx) => {
        const [x, y] = projectLonLat(lon, lat);
        return `${idx === 0 ? 'M' : 'L'}${x},${y}`;
      })
      .join(' ') + ' Z'
  );
}

/** Accurate Natural-Earth-style simplified geographic landmass polygons ([lon, lat]) */
const LAND_POLYGONS: [number, number][][] = [
  // North America
  [
    [-166, 65], [-162, 70], [-140, 70], [-125, 70], [-110, 68], [-95, 68], [-82, 64],
    [-78, 53], [-64, 60], [-55, 52], [-60, 46], [-67, 45], [-70, 42], [-75, 39],
    [-76, 35], [-81, 31], [-80, 25], [-83, 29], [-90, 29], [-97, 26], [-97, 20],
    [-90, 21], [-87, 16], [-83, 10], [-78, 8], [-80, 7], [-85, 11], [-92, 15],
    [-105, 20], [-110, 24], [-114, 31], [-117, 33], [-122, 37], [-124, 42],
    [-124, 49], [-131, 55], [-140, 60], [-152, 60], [-160, 56], [-166, 60],
  ],
  // Greenland
  [
    [-44, 60], [-36, 65], [-22, 70], [-18, 76], [-42, 76], [-56, 74], [-52, 66], [-48, 61],
  ],
  // Cuba / Caribbean
  [[-84, 22], [-74, 20], [-75, 21], [-82, 23]],
  // South America
  [
    [-78, 9], [-72, 12], [-62, 10], [-50, 1], [-35, -6], [-38, -14], [-41, -22],
    [-48, -26], [-53, -34], [-62, -39], [-66, -46], [-69, -54], [-73, -53],
    [-75, -45], [-72, -35], [-70, -18], [-81, -5], [-79, 2],
  ],
  // UK & Ireland
  [[-6, 50], [1, 51], [1, 55], [-3, 58], [-6, 57], [-5, 52]],
  [[-10, 52], [-6, 52], [-6, 55], [-10, 54]],
  // Iceland
  [[-24, 64], [-14, 65], [-16, 66], [-23, 66]],
  // Continental Europe & Scandinavia
  [
    [-9, 37], [-9, 43], [-2, 43], [-4, 48], [2, 51], [8, 54], [10, 57], [12, 55],
    [18, 54], [21, 56], [24, 60], [21, 64], [16, 69], [28, 71], [32, 69], [40, 66],
    [56, 69], [60, 60], [50, 52], [42, 47], [38, 45], [30, 46], [28, 41], [23, 38],
    [19, 40], [14, 45], [16, 40], [13, 39], [9, 44], [3, 42], [-2, 37], [-6, 36],
  ],
  // Africa
  [
    [-17, 15], [-13, 28], [-6, 36], [3, 37], [11, 37], [11, 33], [20, 32], [32, 31],
    [35, 25], [40, 16], [43, 12], [51, 11], [45, 2], [40, -6], [40, -16], [35, -24],
    [28, -33], [19, -35], [15, -26], [12, -16], [12, -6], [9, 4], [2, 6], [-8, 5],
    [-15, 11],
  ],
  // Madagascar
  [[44, -25], [47, -25], [50, -14], [48, -12], [44, -19]],
  // Asia + Middle East + India + SE Asia
  [
    [27, 40], [36, 42], [42, 42], [49, 40], [55, 45], [60, 56], [62, 69], [85, 73],
    [110, 74], [140, 72], [172, 66], [164, 58], [156, 51], [142, 54], [136, 44],
    [129, 35], [126, 39], [122, 40], [120, 36], [122, 31], [119, 25], [114, 22],
    [108, 21], [109, 12], [105, 9], [101, 13], [104, 1], [100, 6], [98, 16],
    [92, 21], [89, 22], [85, 20], [80, 13], [77, 8], [73, 19], [68, 24], [61, 25],
    [56, 26], [51, 26], [48, 30], [56, 24], [59, 22], [53, 16], [44, 13], [39, 21],
    [35, 29], [36, 36], [27, 37],
  ],
  // Sri Lanka
  [[80, 9], [82, 7], [80, 6], [79, 8]],
  // Japan
  [[130, 32], [136, 34], [141, 38], [145, 44], [141, 45], [139, 39], [133, 35]],
  // Taiwan & Philippines
  [[120, 22], [122, 25], [121, 25], [120, 23]],
  [[120, 18], [123, 14], [126, 7], [123, 6], [121, 12], [119, 16]],
  // Indonesia (Sumatra, Java, Borneo, Sulawesi, New Guinea)
  [[95, 5], [105, -6], [103, -6], [95, 3]],
  [[106, -6], [115, -8], [114, -9], [105, -7]],
  [[109, 1], [118, 6], [118, -3], [111, -3]],
  [[131, -2], [141, -3], [149, -10], [142, -9], [133, -4]],
  // Australia
  [
    [114, -22], [122, -18], [131, -12], [137, -15], [142, -11], [146, -18],
    [153, -27], [150, -37], [141, -38], [135, -34], [125, -33], [115, -34],
    [113, -27],
  ],
  // New Zealand
  [[167, -46], [174, -41], [178, -37], [175, -35], [172, -40], [166, -45]],
];

const LAND_PATHS = LAND_POLYGONS.map(polyToPath);

interface PortSeed {
  match: RegExp;
  code: string;
  label: string;
  lon: number;
  lat: number;
}

const KNOWN_PORTS: PortSeed[] = [
  { match: /chattogram|chittagong|ctg|cgp/i, code: 'CGP', label: 'Chattogram, Bangladesh', lon: 91.8, lat: 22.3 },
  { match: /mongla|mgl/i, code: 'MGL', label: 'Mongla, Bangladesh', lon: 89.6, lat: 22.4 },
  { match: /dhaka|dac|benapole/i, code: 'DAC', label: 'Dhaka, Bangladesh', lon: 90.4, lat: 23.8 },
  { match: /hamburg|ham/i, code: 'HAM', label: 'Hamburg, Germany', lon: 10.0, lat: 53.5 },
  { match: /rotterdam|rtm|netherlands/i, code: 'RTM', label: 'Rotterdam, Netherlands', lon: 4.5, lat: 51.9 },
  { match: /antwerp|anr|belgium/i, code: 'ANR', label: 'Antwerp, Belgium', lon: 4.4, lat: 51.2 },
  { match: /felixstowe|london|uk|fxt|lhr/i, code: 'FXT', label: 'London / Felixstowe, UK', lon: 1.3, lat: 51.9 },
  { match: /barcelona|valencia|spain|bcn/i, code: 'BCN', label: 'Barcelona, Spain', lon: 2.2, lat: 41.4 },
  { match: /le havre|paris|france|cdg/i, code: 'LEH', label: 'Le Havre, France', lon: 0.1, lat: 49.5 },
  { match: /genoa|italy|goa/i, code: 'GOA', label: 'Genoa, Italy', lon: 8.9, lat: 44.4 },
  { match: /los angeles|long beach|lax/i, code: 'LAX', label: 'Los Angeles, USA', lon: -118.2, lat: 34.0 },
  { match: /new york|newark|savannah|usa|nyc/i, code: 'NYC', label: 'New York, USA', lon: -74.0, lat: 40.7 },
  { match: /dubai|jebel ali|uae|dxb/i, code: 'DXB', label: 'Dubai, UAE', lon: 55.3, lat: 25.2 },
  { match: /singapore|sin/i, code: 'SIN', label: 'Singapore, SG', lon: 103.8, lat: 1.35 },
  { match: /tokyo|osaka|japan|tyo/i, code: 'TYO', label: 'Tokyo, Japan', lon: 139.7, lat: 35.7 },
  { match: /sydney|melbourne|australia|syd/i, code: 'SYD', label: 'Sydney, Australia', lon: 151.2, lat: -33.9 },
  { match: /toronto|montreal|vancouver|canada/i, code: 'YVR', label: 'Vancouver, Canada', lon: -123.1, lat: 49.3 },
];

function makePort(code: string, label: string, lon: number, lat: number): PortPoint {
  const [x, y] = projectLonLat(lon, lat);
  return { code, label, lon, lat, x, y };
}

export function resolvePortPoint(raw: string | null | undefined, isOrigin: boolean): PortPoint {
  const clean = (raw ?? '').trim();
  if (clean) {
    for (const entry of KNOWN_PORTS) {
      if (entry.match.test(clean)) {
        return makePort(entry.code, clean, entry.lon, entry.lat);
      }
    }
    const fallbackCode =
      clean
        .replace(/[^A-Za-z]/g, '')
        .slice(0, 3)
        .toUpperCase() || (isOrigin ? 'CGP' : 'DST');
    return isOrigin
      ? makePort(fallbackCode, clean, 91.8, 22.3)
      : makePort(fallbackCode, clean, 10.0, 53.5);
  }
  return isOrigin
    ? makePort('CGP', 'Chattogram, Bangladesh', 91.8, 22.3)
    : makePort('HAM', 'Hamburg, Germany', 10.0, 53.5);
}

function progressForStatus(status: ShipmentStatus): number {
  switch (status) {
    case 'draft':
      return 0.18;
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

const AMBIENT_HUBS: [number, number][] = [
  [-118.2, 34.0], // LAX
  [-74.0, 40.7],  // NYC
  [-46.6, -23.5], // GRU
  [1.3, 51.9],    // UK
  [10.0, 53.5],   // HAM
  [18.4, -33.9],  // CPT
  [55.3, 25.2],   // DXB
  [91.8, 22.3],   // CGP
  [103.8, 1.35],  // SIN
  [139.7, 35.7],  // TYO
  [151.2, -33.9], // SYD
];

export default function ExportRouteMap({
  portOfLoading,
  portOfDischarge,
  status,
  openErrors,
  reference,
  daysLeft,
  embedded = false,
}: {
  portOfLoading: string | null;
  portOfDischarge: string | null;
  status: ShipmentStatus;
  openErrors: number;
  reference: string;
  daysLeft: number | null;
  /** When true, omits outer card radius/border so it blends flush inside a unified tracking pane */
  embedded?: boolean;
}) {
  const uid = useId().replace(/:/g, '');
  const origin = resolvePortPoint(portOfLoading, true);
  const dest = resolvePortPoint(portOfDischarge, false);

  const midX = (origin.x + dest.x) / 2;
  const dist = Math.hypot(dest.x - origin.x, dest.y - origin.y);
  const arcLift = Math.min(115, Math.max(42, dist * 0.28));
  const ctrlY = Math.max(28, Math.min(origin.y, dest.y) - arcLift);

  const t = progressForStatus(status);
  const markerX = (1 - t) * (1 - t) * origin.x + 2 * (1 - t) * t * midX + t * t * dest.x;
  const markerY = (1 - t) * (1 - t) * origin.y + 2 * (1 - t) * t * ctrlY + t * t * dest.y;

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

  // Transit waypoint label (derived logically from corridor)
  const transitLabel =
    dest.lon < -30
      ? 'Suez / Atlantic'
      : dest.lon < 35
        ? 'Suez / Med Corridor'
        : 'Malacca / Asia';

  const originPctX = Math.min(82, Math.max(18, (origin.x / MAP_W) * 100));
  const originPctY = Math.min(82, Math.max(20, (origin.y / MAP_H) * 100));
  const destPctX = Math.min(82, Math.max(18, (dest.x / MAP_W) * 100));
  const destPctY = Math.min(78, Math.max(20, (dest.y / MAP_H) * 100));
  const markerPctX = Math.min(80, Math.max(20, (markerX / MAP_W) * 100));
  const markerPctY = Math.min(74, Math.max(16, (markerY / MAP_H) * 100));

  return (
    <div
      className={`relative bg-[#0c1014] dark:bg-[#0e1013] overflow-hidden select-none ${
        embedded ? '' : 'rounded-2xl border border-line'
      }`}
    >
      {/* Subtle coordinate grid backdrop */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-30"
        style={{
          backgroundImage:
            'radial-gradient(rgba(210, 227, 170, 0.25) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      />

      {/* Top overlay strip */}
      <div className="relative z-20 px-4 pt-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/[0.08] border border-white/15 text-white font-mono text-[11px] backdrop-blur-md">
          <Ship className="w-3.5 h-3.5 text-[#D2E3AA]" />
          <span>
            {reference} · {origin.code} → {dest.code}
          </span>
        </span>
        <span
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border backdrop-blur-md"
          style={{
            backgroundColor: `${routeColor}22`,
            borderColor: `${routeColor}55`,
            color: routeColor === '#EFC352' ? '#FDE68A' : '#FFFFFF',
          }}
        >
          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: routeColor }} />
          <span>{statusPill}</span>
        </span>
      </div>

      {/* Real-Geography Dotted World Map Stage */}
      <div className="relative w-full h-[265px] sm:h-[330px]">
        <svg
          viewBox={`0 0 ${MAP_W} ${MAP_H}`}
          preserveAspectRatio="xMidYMid meet"
          className="w-full h-full relative z-10"
          role="img"
          aria-label={`Export route from ${origin.label} to ${dest.label}`}
        >
          <defs>
            {/* Fine luminous dot-matrix pattern filling the continents (matching reference map) */}
            <pattern
              id={`landDots-${uid}`}
              width="6"
              height="6"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="2" cy="2" r="1.05" fill="rgba(255, 255, 255, 0.24)" />
            </pattern>

            <linearGradient id={`routeArc-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#D2E3AA" stopOpacity="0.95" />
              <stop offset="50%" stopColor={routeColor} stopOpacity="1" />
              <stop offset="100%" stopColor="#41B784" stopOpacity="0.95" />
            </linearGradient>

            <radialGradient id={`originGlow-${uid}`}>
              <stop offset="0%" stopColor="#D2E3AA" stopOpacity="0.55" />
              <stop offset="55%" stopColor="#D2E3AA" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#D2E3AA" stopOpacity="0" />
            </radialGradient>

            <radialGradient id={`destGlow-${uid}`}>
              <stop offset="0%" stopColor="#41B784" stopOpacity="0.55" />
              <stop offset="55%" stopColor="#41B784" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#41B784" stopOpacity="0" />
            </radialGradient>

            <filter id={`softGlow-${uid}`} x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur stdDeviation="4.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Subtle latitude / longitude maritime guide lines */}
          <g stroke="rgba(255,255,255,0.045)" strokeWidth="0.75">
            {[110, 220, 330].map((y) => (
              <line key={`lat-${y}`} x1="0" y1={y} x2={MAP_W} y2={y} />
            ))}
            {[160, 320, 480, 640, 800].map((x) => (
              <line key={`lon-${x}`} x1={x} y1="0" x2={x} y2={MAP_H} />
            ))}
          </g>

          {/* Real Continents: solid base tint + crisp dotted texture + hairline coastline */}
          <g>
            {LAND_PATHS.map((d, idx) => (
              <g key={idx}>
                <path
                  d={d}
                  fill="rgba(255, 255, 255, 0.055)"
                  stroke="rgba(255, 255, 255, 0.2)"
                  strokeWidth="0.9"
                  strokeLinejoin="round"
                />
                <path d={d} fill={`url(#landDots-${uid})`} />
              </g>
            ))}
          </g>

          {/* Ambient global trade hubs (glowing dots like reference) */}
          {AMBIENT_HUBS.map(([lon, lat], idx) => {
            const [hx, hy] = projectLonLat(lon, lat);
            return (
              <g key={idx}>
                <circle cx={hx} cy={hy} r="6.5" fill="rgba(255,255,255,0.08)" />
                <circle cx={hx} cy={hy} r="2.2" fill="rgba(255,255,255,0.58)" />
              </g>
            );
          })}

          {/* Soft atmospheric port halos */}
          <circle cx={origin.x} cy={origin.y} r="34" fill={`url(#originGlow-${uid})`} />
          <circle cx={dest.x} cy={dest.y} r="34" fill={`url(#destGlow-${uid})`} />

          {/* Dashed full trade corridor */}
          <path
            d={`M ${origin.x} ${origin.y} Q ${midX} ${ctrlY} ${dest.x} ${dest.y}`}
            fill="none"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="1.8"
            strokeDasharray="4 5"
          />

          {/* Active illuminated route arc */}
          <path
            d={`M ${origin.x} ${origin.y} Q ${midX} ${ctrlY} ${dest.x} ${dest.y}`}
            fill="none"
            stroke={`url(#routeArc-${uid})`}
            strokeWidth="2.4"
            strokeLinecap="round"
          />

          {/* Origin beacon */}
          <g filter={`url(#softGlow-${uid})`}>
            <circle cx={origin.x} cy={origin.y} r="10" fill="#D2E3AA" fillOpacity="0.22" />
            <circle
              cx={origin.x}
              cy={origin.y}
              r="4.2"
              fill="#D2E3AA"
              stroke="#165144"
              strokeWidth="1.6"
            />
          </g>

          {/* Destination beacon */}
          <g filter={`url(#softGlow-${uid})`}>
            <circle cx={dest.x} cy={dest.y} r="10" fill="#41B784" fillOpacity="0.25" />
            <circle
              cx={dest.x}
              cy={dest.y}
              r="4.2"
              fill="#41B784"
              stroke="#ffffff"
              strokeWidth="1.6"
            />
          </g>

          {/* Live transit vessel beacon */}
          <g transform={`translate(${markerX}, ${markerY})`} filter={`url(#softGlow-${uid})`}>
            <circle r="12" fill={routeColor} fillOpacity="0.25" />
            <circle r="5.5" fill={routeColor} stroke="#ffffff" strokeWidth="1.8" />
          </g>
        </svg>

        {/* Pinned Floating Map Callout Pills (Desktop, positioned near actual port coordinates) */}
        <div
          style={{ left: `${markerPctX}%`, top: `${Math.max(10, markerPctY - 12)}%` }}
          className="hidden sm:inline-flex absolute z-20 -translate-x-1/2 -translate-y-full items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#151a20]/90 border border-white/15 text-[11px] text-white backdrop-blur-md shadow-lg whitespace-nowrap pointer-events-none"
        >
          <span className="text-white/55">Transit</span>
          <span className="font-semibold text-[#D2E3AA]">{transitLabel}</span>
        </div>

        <div
          style={{ left: `${originPctX}%`, top: `${Math.min(86, originPctY + 10)}%` }}
          className="hidden sm:inline-flex absolute z-20 -translate-x-1/2 items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#151a20]/90 border border-white/15 text-[11px] text-white backdrop-blur-md shadow-lg whitespace-nowrap pointer-events-none"
        >
          <span className="text-white/55">From</span>
          <span className="font-semibold">{origin.label.split(',')[0]}</span>
          <span className="font-mono text-[#D2E3AA]">{origin.code}</span>
        </div>

        <div
          style={{ left: `${destPctX}%`, top: `${Math.min(84, destPctY + 11)}%` }}
          className="hidden sm:inline-flex absolute z-20 -translate-x-1/2 items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#151a20]/90 border border-white/15 text-[11px] text-white backdrop-blur-md shadow-lg whitespace-nowrap pointer-events-none"
        >
          <span className="text-white/55">Dest</span>
          <span className="font-semibold">{dest.label.split(',')[0]}</span>
          <span className="font-mono text-[#41B784]">{dest.code}</span>
        </div>
      </div>

      {/* Mobile Compact Route Footer (< sm) */}
      <div className="sm:hidden relative z-20 px-4 pb-3 flex items-center justify-between gap-2 text-[11px]">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-white">
          <span className="text-white/60">From</span>
          <span className="font-semibold">{origin.code}</span>
        </div>
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-white">
          <span className="text-white/60">Dest</span>
          <span className="font-semibold">{dest.code}</span>
        </div>
      </div>
    </div>
  );
}
