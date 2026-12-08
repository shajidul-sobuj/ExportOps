'use client';

import React from 'react';
import { Ship } from 'lucide-react';
import type { ShipmentStatus } from '@/lib/documents/constants';

export interface PortPoint {
  code: string;
  label: string;
  x: number; // 0..900 SVG viewBox
  y: number; // 0..420 SVG viewBox
}

const KNOWN_PORTS: { match: RegExp; point: PortPoint }[] = [
  { match: /chattogram|chittagong|ctg|cgp/i, point: { code: 'CGP', label: 'Chattogram, BD', x: 642, y: 215 } },
  { match: /mongla|mgl/i, point: { code: 'MGL', label: 'Mongla, BD', x: 636, y: 218 } },
  { match: /dhaka|dac|benapole/i, point: { code: 'DAC', label: 'Dhaka, BD', x: 638, y: 208 } },
  { match: /hamburg|ham/i, point: { code: 'HAM', label: 'Hamburg, DE', x: 458, y: 124 } },
  { match: /rotterdam|rtm|netherlands/i, point: { code: 'RTM', label: 'Rotterdam, NL', x: 446, y: 129 } },
  { match: /antwerp|anr|belgium/i, point: { code: 'ANR', label: 'Antwerp, BE', x: 444, y: 133 } },
  { match: /felixstowe|london|uk|fxt|lhr/i, point: { code: 'FXT', label: 'London / Felixstowe, UK', x: 432, y: 127 } },
  { match: /barcelona|valencia|spain|bcn/i, point: { code: 'BCN', label: 'Barcelona, ES', x: 438, y: 162 } },
  { match: /le havre|paris|france|cdg/i, point: { code: 'LEH', label: 'Le Havre, FR', x: 435, y: 140 } },
  { match: /genoa|italy|goa/i, point: { code: 'GOA', label: 'Genoa, IT', x: 458, y: 155 } },
  { match: /los angeles|long beach|lax/i, point: { code: 'LAX', label: 'Los Angeles, USA', x: 156, y: 184 } },
  { match: /new york|newark|savannah|usa|nyc/i, point: { code: 'NYC', label: 'New York, USA', x: 248, y: 162 } },
  { match: /dubai|jebel ali|uae|dxb/i, point: { code: 'DXB', label: 'Dubai, UAE', x: 566, y: 212 } },
  { match: /singapore|sin/i, point: { code: 'SIN', label: 'Singapore, SG', x: 682, y: 278 } },
  { match: /tokyo|osaka|japan|tyo/i, point: { code: 'TYO', label: 'Tokyo, JP', x: 766, y: 175 } },
  { match: /sydney|melbourne|australia|syd/i, point: { code: 'SYD', label: 'Sydney, AU', x: 792, y: 344 } },
  { match: /toronto|montreal|vancouver|canada/i, point: { code: 'YVR', label: 'Canada Port', x: 225, y: 144 } },
];

export function resolvePortPoint(raw: string | null | undefined, isOrigin: boolean): PortPoint {
  const clean = (raw ?? '').trim();
  if (clean) {
    for (const entry of KNOWN_PORTS) {
      if (entry.match.test(clean)) {
        return { ...entry.point, label: clean };
      }
    }
    const fallbackCode = clean
      .replace(/[^A-Za-z]/g, '')
      .slice(0, 3)
      .toUpperCase() || (isOrigin ? 'CGP' : 'DST');
    return isOrigin
      ? { code: fallbackCode, label: clean, x: 642, y: 215 }
      : { code: fallbackCode, label: clean, x: 458, y: 132 };
  }
  return isOrigin
    ? { code: 'CGP', label: 'Chattogram, Bangladesh', x: 642, y: 215 }
    : { code: 'HAM', label: 'Hamburg, Germany', x: 458, y: 124 };
}

function progressForStatus(status: ShipmentStatus): number {
  switch (status) {
    case 'draft':
      return 0.14;
    case 'in_progress':
      return 0.38;
    case 'ready_to_ship':
      return 0.62;
    case 'shipped':
      return 0.84;
    case 'closed':
      return 1;
    default:
      return 0.35;
  }
}

const TRADE_HUBS = [
  { x: 156, y: 184 }, // LAX
  { x: 248, y: 162 }, // NYC
  { x: 295, y: 300 }, // SA
  { x: 432, y: 127 }, // UK
  { x: 458, y: 124 }, // HAM
  { x: 495, y: 292 }, // ZA
  { x: 566, y: 212 }, // DXB
  { x: 642, y: 215 }, // CGP
  { x: 682, y: 278 }, // SIN
  { x: 766, y: 175 }, // TYO
];

export default function ExportRouteMap({
  portOfLoading,
  portOfDischarge,
  status,
  openErrors,
  reference,
  daysLeft,
}: {
  portOfLoading: string | null;
  portOfDischarge: string | null;
  status: ShipmentStatus;
  openErrors: number;
  reference: string;
  daysLeft: number | null;
}) {
  const origin = resolvePortPoint(portOfLoading, true);
  const dest = resolvePortPoint(portOfDischarge, false);

  // Quadratic curve control point arcing northward across Eurasian / transoceanic corridor
  const midX = (origin.x + dest.x) / 2;
  const dist = Math.hypot(dest.x - origin.x, dest.y - origin.y);
  const arcLift = Math.min(110, Math.max(40, dist * 0.28));
  const ctrlY = Math.max(36, Math.min(origin.y, dest.y) - arcLift);

  const t = progressForStatus(status);
  // Point along quadratic Bezier at parameter t
  const markerX =
    (1 - t) * (1 - t) * origin.x + 2 * (1 - t) * t * midX + t * t * dest.x;
  const markerY =
    (1 - t) * (1 - t) * origin.y + 2 * (1 - t) * t * ctrlY + t * t * dest.y;

  const routeColor =
    openErrors > 0 ? '#DD5555' : status === 'ready_to_ship' || status === 'shipped' ? '#41B784' : '#EFC352';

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

  return (
    <div className="relative rounded-2xl border border-line bg-[#0f1419] dark:bg-[#111316] overflow-hidden select-none">
      {/* Subtle coordinate dot matrix */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-25"
        style={{
          backgroundImage: 'radial-gradient(rgba(210, 227, 170, 0.35) 1px, transparent 1px)',
          backgroundSize: '18px 18px',
        }}
      />

      {/* Top left route badge */}
      <div className="relative z-10 px-4 pt-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-white font-mono text-[11px] backdrop-blur-sm">
          <Ship className="w-3.5 h-3.5 text-[#D2E3AA]" />
          <span>
            {reference} · {origin.code} → {dest.code}
          </span>
        </span>
        <span
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border backdrop-blur-sm"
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

      {/* Vector Global Trade Map */}
      <svg
        viewBox="0 0 900 390"
        className="w-full h-[230px] sm:h-[280px] relative z-10"
        role="img"
        aria-label={`Export route from ${origin.label} to ${dest.label}`}
      >
        <defs>
          <linearGradient id="routeArcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#D2E3AA" stopOpacity="0.9" />
            <stop offset="50%" stopColor={routeColor} stopOpacity="1" />
            <stop offset="100%" stopColor="#41B784" stopOpacity="0.9" />
          </linearGradient>
          <filter id="softGlow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Simplified stylized world continent shapes */}
        <g fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.16)" strokeWidth="1">
          {/* North America */}
          <path d="M88,82 L145,62 L225,68 L272,115 L254,162 L220,185 L196,214 L165,204 L132,168 L104,132 Z" />
          {/* South America */}
          <path d="M222,226 L266,232 L308,268 L294,328 L266,366 L246,356 L236,304 L214,254 Z" />
          {/* Europe */}
          <path d="M408,82 L456,66 L516,74 L528,118 L496,154 L452,164 L418,154 L406,120 Z" />
          {/* Africa */}
          <path d="M412,174 L478,166 L528,196 L538,252 L500,322 L462,324 L436,262 L404,218 Z" />
          {/* Asia */}
          <path d="M524,78 L650,64 L768,94 L792,158 L758,208 L704,258 L652,244 L624,216 L584,228 L536,192 L516,136 Z" />
          {/* SE Asia / Maritime */}
          <path d="M674,268 L718,266 L732,284 L684,288 Z" />
          {/* Australia */}
          <path d="M726,302 L796,296 L822,334 L786,364 L732,350 Z" />
        </g>

        {/* Subtle ambient trade hub beacons */}
        {TRADE_HUBS.map((hub, idx) => (
          <circle
            key={idx}
            cx={hub.x}
            cy={hub.y}
            r="2.5"
            fill="rgba(255,255,255,0.28)"
          />
        ))}

        {/* Dashed full route corridor */}
        <path
          d={`M ${origin.x} ${origin.y} Q ${midX} ${ctrlY} ${dest.x} ${dest.y}`}
          fill="none"
          stroke="rgba(255,255,255,0.2)"
          strokeWidth="2"
          strokeDasharray="5 5"
        />

        {/* Active illuminated trade arc */}
        <path
          d={`M ${origin.x} ${origin.y} Q ${midX} ${ctrlY} ${dest.x} ${dest.y}`}
          fill="none"
          stroke="url(#routeArcGrad)"
          strokeWidth="2.6"
          strokeLinecap="round"
        />

        {/* Origin beacon */}
        <g filter="url(#softGlow)">
          <circle cx={origin.x} cy={origin.y} r="9" fill="#D2E3AA" fillOpacity="0.22" />
          <circle cx={origin.x} cy={origin.y} r="4.5" fill="#D2E3AA" stroke="#165144" strokeWidth="1.5" />
        </g>

        {/* Destination beacon */}
        <g filter="url(#softGlow)">
          <circle cx={dest.x} cy={dest.y} r="9" fill="#41B784" fillOpacity="0.24" />
          <circle cx={dest.x} cy={dest.y} r="4.5" fill="#41B784" stroke="#ffffff" strokeWidth="1.5" />
        </g>

        {/* Active cargo / vessel marker */}
        <g transform={`translate(${markerX}, ${markerY})`} filter="url(#softGlow)">
          <circle r="11" fill={routeColor} fillOpacity="0.25" />
          <circle r="5.5" fill={routeColor} stroke="#ffffff" strokeWidth="1.8" />
        </g>
      </svg>

      {/* Floating Origin & Destination Cards (matching tracking screenshot) */}
      <div className="relative z-10 px-4 pb-3.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 text-white backdrop-blur-md">
          <span className="text-white/60">From</span>
          <span className="font-semibold">{origin.label}</span>
          <span className="font-mono text-[#D2E3AA]">({origin.code})</span>
        </div>
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 text-white backdrop-blur-md">
          <span className="text-white/60">Dest</span>
          <span className="font-semibold">{dest.label}</span>
          <span className="font-mono text-[#41B784]">({dest.code})</span>
        </div>
      </div>
    </div>
  );
}
