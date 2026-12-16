import { memo } from 'react';

/**
 * Decorative vector art for the landing scroll film. Neutral steel greys so it reads on both
 * themes; the only brand colour is a thin ExportOps band on the container.
 */

const RIBS_SIDE = Array.from({ length: 30 }, (_, i) => 30 + i * 10);
const RIBS_TOP = Array.from({ length: 18 }, (_, i) => 12 + i * 8.2);

/** 40ft container, side elevation. 300 × 84 user units, origin at its top-left. */
const ContainerSide = memo(function ContainerSide() {
  return (
    <g>
      <rect x="0" y="0" width="300" height="84" rx="2" fill="#D9DEDC" stroke="#8C9894" strokeWidth="1.2" />
      {RIBS_SIDE.map((x) => (
        <rect key={x} x={x - 30 + 4} y="4" width="4" height="76" fill="#C3CAC7" />
      ))}
      <rect x="0" y="0" width="300" height="5" fill="#B7BFBC" />
      <rect x="0" y="79" width="300" height="5" fill="#AEB7B4" />
      <rect x="0" y="66" width="300" height="5" fill="#165144" />
      <rect x="14" y="14" width="62" height="16" rx="1.5" fill="#165144" />
      <text
        x="45"
        y="25.5"
        textAnchor="middle"
        fontSize="9"
        fontWeight="700"
        letterSpacing="0.6"
        fill="#F2F6F4"
        fontFamily="var(--font-display), sans-serif"
      >
        EXPORTOPS
      </text>
      {[0, 294].map((x) =>
        [0, 78].map((y) => <rect key={`${x}-${y}`} x={x} y={y} width="6" height="6" fill="#6F7D78" />),
      )}
    </g>
  );
});

const WHEELS = [44, 78, 112, 336, 404, 438];

/**
 * Side-view tractor and trailer with an overhead spreader. `containerLift` and `spreaderLift`
 * run 0..1 (0 = resting on the trailer); `wheelDeg` turns the hubs.
 */
export function SideTruckScene({
  containerLift,
  spreaderLift,
  wheelDeg,
}: {
  containerLift: number;
  spreaderLift: number;
  wheelDeg: number;
}) {
  const containerY = 196 - containerLift * 190;
  const spreaderY = containerY - 14 - (spreaderLift - containerLift) * 900;
  return (
    <svg viewBox="0 0 480 330" overflow="visible" aria-hidden="true" className="h-auto w-full">
      {/* Overhead spreader and cables (run off the top of the stage) */}
      <g style={{ transform: `translateY(${spreaderY}px)` }}>
        {[38, 132, 228, 322].map((x) => (
          <line key={x} x1={x} y1="-900" x2={x} y2="6" stroke="#5C6965" strokeWidth="1.6" />
        ))}
        <rect x="14" y="0" width="332" height="14" rx="2" fill="#1C2523" />
        <rect x="14" y="0" width="332" height="3" fill="#D2E3AA" />
        <rect x="130" y="-12" width="100" height="14" rx="2" fill="#2A3532" />
      </g>

      {/* Container (lowered onto the trailer) */}
      <g style={{ transform: `translate(30px, ${containerY}px)` }}>
        <ContainerSide />
      </g>

      {/* Trailer chassis */}
      <rect x="22" y="280" width="330" height="10" rx="2" fill="#1A2220" />
      <rect x="150" y="290" width="70" height="10" rx="1.5" fill="#26302D" />
      <rect x="352" y="270" width="26" height="12" rx="2" fill="#1F2826" />

      {/* Tractor */}
      <path
        d="M372 200 H430 C440 200 447 206 451 216 L462 244 C464 249 465 254 465 259 V292 H368 V206 C368 202.7 370.7 200 374 200 Z"
        className="fill-[#151C1B] stroke-[#33403C] dark:fill-[#3E4A47] dark:stroke-[#5E6E69]"
        strokeWidth="1.2"
      />
      <path d="M416 210 H436 L448 240 H416 Z" fill="#0A0F0E" stroke="#4A5A55" strokeWidth="1" />
      <rect x="380" y="210" width="28" height="30" rx="2" fill="#0A0F0E" />
      <rect x="452" y="262" width="11" height="16" rx="1.5" fill="#26302D" />
      <rect x="456" y="281" width="8" height="5" rx="1" fill="#D2E3AA" />
      <rect x="376" y="268" width="38" height="14" rx="3" fill="#26302D" />
      <rect x="366" y="186" width="5" height="30" rx="1.5" fill="#33403C" />

      {/* Wheels */}
      {WHEELS.map((cx) => (
        <g key={cx} transform={`translate(${cx} 310)`}>
          <circle r="19" className="fill-[#0B0F0E] stroke-[#0B0F0E] dark:stroke-[#4A5753]" strokeWidth="1.5" />
          <circle r="11" fill="#3B4743" />
          <g transform={`rotate(${wheelDeg})`}>
            <rect x="-1" y="-9" width="2" height="18" fill="#C9D0CD" />
            <rect x="-9" y="-1" width="18" height="2" fill="#C9D0CD" />
          </g>
          <circle r="3.5" fill="#151C1B" />
        </g>
      ))}
    </svg>
  );
}

/** Top-down tractor-trailer facing east (cab on the right). 180 × 50 user units. */
export const TopDownTruck = memo(function TopDownTruck() {
  return (
    <svg viewBox="0 0 180 50" aria-hidden="true" className="h-auto w-full" overflow="visible">
      <rect x="0" y="3" width="134" height="44" rx="2.5" fill="#DDE2E0" stroke="#8C9894" strokeWidth="1" />
      {RIBS_TOP.map((x) => (
        <rect key={x} x={x - 4} y="6" width="3.2" height="38" fill="#C6CDCA" />
      ))}
      <rect x="118" y="3" width="5" height="44" fill="#165144" />
      <rect x="134" y="18" width="10" height="14" fill="#1F2826" />
      <path
        d="M144 6 H168 C174 6 178 11 178 17 V33 C178 39 174 44 168 44 H144 Z"
        className="fill-[#151C1B] stroke-[#3B4743] dark:fill-[#46534F] dark:stroke-[#6B7B76]"
        strokeWidth="1"
      />
      <rect x="166" y="10" width="7" height="30" rx="2" fill="#0A0F0E" />
      <rect x="150" y="2" width="5" height="3" rx="1" fill="#3B4743" />
      <rect x="150" y="45" width="5" height="3" rx="1" fill="#3B4743" />
      <rect x="177" y="8" width="2.5" height="7" rx="1" fill="#D2E3AA" />
      <rect x="177" y="35" width="2.5" height="7" rx="1" fill="#D2E3AA" />
    </svg>
  );
});
