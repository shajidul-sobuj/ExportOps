/**
 * Pure timeline math and content for the landing page's pinned scroll film
 * (`ScrollFreightJourney`): factory dock → export desk → Dhaka–Chattogram road → port → sea.
 *
 * One scroll progress value `p` in [0..1] drives every scene. Everything here is pure and
 * deterministic so it can be unit-tested and so reduced-motion / static renders never depend on it.
 */

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function lerp(start: number, end: number, t: number): number {
  return start + (end - start) * clamp01(t);
}

export function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

export function easeInOutCubic(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

/** Local progress of `p` inside the window [start, end], clamped to [0..1]. */
export function segment(p: number, start: number, end: number): number {
  if (end <= start) return p >= end ? 1 : 0;
  return clamp01((p - start) / (end - start));
}

/** Fades in over [inStart, inEnd] and, when given, out over [outStart, outEnd]. */
export function fadeWindow(
  p: number,
  inStart: number,
  inEnd: number,
  outStart = Number.POSITIVE_INFINITY,
  outEnd = Number.POSITIVE_INFINITY,
): number {
  return Math.min(segment(p, inStart, inEnd), 1 - segment(p, outStart, outEnd));
}

export type FilmChapterId = 'dock' | 'desk' | 'road' | 'port';

export interface FilmChapter {
  id: FilmChapterId;
  index: string;
  label: string;
  start: number;
  end: number;
}

/** Chapter windows on the film timeline; they tile [0..1] without gaps. */
export const FILM_CHAPTERS: readonly FilmChapter[] = [
  { id: 'dock', index: '01', label: 'Factory dock', start: 0, end: 0.13 },
  { id: 'desk', index: '02', label: 'Export desk', start: 0.13, end: 0.42 },
  { id: 'road', index: '03', label: 'To Chattogram', start: 0.42, end: 0.76 },
  { id: 'port', index: '04', label: 'Vessel cut-off', start: 0.76, end: 1 },
] as const;

export function activeChapterIndex(p: number): number {
  const c = clamp01(p);
  const i = FILM_CHAPTERS.findIndex((ch) => c < ch.end);
  return i === -1 ? FILM_CHAPTERS.length - 1 : i;
}

/* ------------------------------------------------------------------ */
/* Road: straight run in from the left, quarter turn, long run south. */
/* ------------------------------------------------------------------ */

export interface RoadGeometry {
  startX: number;
  y0: number;
  turnRadius: number;
  centerX: number;
  straightLen: number;
  arcLen: number;
  southLen: number;
  total: number;
}

export function roadGeometry(width: number, height: number): RoadGeometry {
  const w = Math.max(320, width);
  const h = Math.max(320, height);
  const turnRadius = Math.round(Math.min(200, w * 0.14));
  const centerX = Math.round(w / 2);
  const startX = -160;
  const y0 = Math.round(h * 0.3);
  const straightLen = centerX - turnRadius - startX;
  const arcLen = (Math.PI * turnRadius) / 2;
  const southLen = Math.round(h * 2.4);
  return {
    startX,
    y0,
    turnRadius,
    centerX,
    straightLen,
    arcLen,
    southLen,
    total: straightLen + arcLen + southLen,
  };
}

/** SVG path for the road centre line, in stage pixels (world space, before camera). */
export function roadPathD(g: RoadGeometry): string {
  const ax = g.centerX - g.turnRadius;
  return [
    `M ${g.startX} ${g.y0}`,
    `L ${ax} ${g.y0}`,
    `A ${g.turnRadius} ${g.turnRadius} 0 0 1 ${g.centerX} ${g.y0 + g.turnRadius}`,
    // Drawn past the end of travel so the road never visibly stops on screen.
    `L ${g.centerX} ${g.y0 + g.turnRadius + g.southLen * 1.6}`,
  ].join(' ');
}

/** Point and heading (degrees, 0 = east, 90 = south) at fraction `s` along the road. */
export function roadPointAt(s: number, g: RoadGeometry): { x: number; y: number; angle: number } {
  const d = clamp01(s) * g.total;
  if (d <= g.straightLen) {
    return { x: g.startX + d, y: g.y0, angle: 0 };
  }
  if (d <= g.straightLen + g.arcLen) {
    const theta = (d - g.straightLen) / g.turnRadius; // 0..π/2
    const cx = g.centerX - g.turnRadius;
    const cy = g.y0 + g.turnRadius;
    return {
      x: cx + g.turnRadius * Math.sin(theta),
      y: cy - g.turnRadius * Math.cos(theta),
      angle: (theta * 180) / Math.PI,
    };
  }
  const south = d - g.straightLen - g.arcLen;
  return { x: g.centerX, y: g.y0 + g.turnRadius + south, angle: 90 };
}

/** Fraction of the road at which the southbound straight begins. */
export function southStartFraction(g: RoadGeometry): number {
  return (g.straightLen + g.arcLen) / g.total;
}

/* ------------------------------------------------------------------ */
/* Frame                                                               */
/* ------------------------------------------------------------------ */

export const DESK_TRACK_ITEMS = 6;

export interface FilmFrame {
  chapter: number;
  /** Dock: container height above the trailer and spreader height above the container (0..1). */
  containerLift: number;
  spreaderLift: number;
  containerLanded: boolean;
  docsChecked: number;
  dockCopy: number;
  /** Desk: dark ground height as a fraction of the stage, truck & typography motion. */
  groundFrac: number;
  truckX: number;
  wheelDeg: number;
  marqueeX: number;
  deskCopy: number;
  trackProgress: number;
  activeService: number;
  /** Road scene. */
  roadOpacity: number;
  sideTruckOpacity: number;
  truck: { x: number; y: number; angle: number };
  cameraY: number;
  roadCopy: number;
  milestonesShown: number;
  kmToPort: number;
  /** Port / sea. */
  seaReveal: number;
  shipScale: number;
  seaHeadline: number;
  seaHeadlineLift: number;
  calloutsShown: number;
  outro: number;
}

export const ROUTE_KM = 248;

export function computeFilmFrame(p: number, width: number, height: number): FilmFrame {
  const c = clamp01(p);
  const g = roadGeometry(width, height);

  // Chapter 01 · dock
  const lower = easeInOutCubic(segment(c, 0.0, 0.085));
  const retract = easeInOutCubic(segment(c, 0.095, 0.13));
  const containerLift = 1 - lower;
  const containerLanded = c >= 0.085;
  const docsChecked = Math.min(5, Math.floor(segment(c, 0.005, 0.09) * 5.999));
  const dockCopy = 1 - segment(c, 0.12, 0.15);

  // Chapter 02 · desk
  const groundFrac = lerp(0.24, 0.56, easeInOutCubic(segment(c, 0.13, 0.19)));
  const drive = segment(c, 0.13, 0.42);
  const truckX = lerp(0, 0.36, easeInOutCubic(drive));
  const wheelDeg = Math.round(drive * 1440);
  const marqueeX = lerp(8, -62, drive);
  const deskCopy = fadeWindow(c, 0.16, 0.2, 0.4, 0.43);
  const trackProgress = easeInOutCubic(segment(c, 0.22, 0.39));
  const activeService = Math.min(
    DESK_TRACK_ITEMS - 1,
    Math.floor(segment(c, 0.2, 0.4) * DESK_TRACK_ITEMS),
  );

  // Chapter 03 · road (dark ground floods the stage, then the camera turns top-down)
  const flood = easeInOutCubic(segment(c, 0.4, 0.45));
  const groundWithFlood = lerp(groundFrac, 1, flood);
  const sideTruckOpacity = 1 - segment(c, 0.42, 0.45);
  const roadOpacity = fadeWindow(c, 0.44, 0.48);
  const roadS = easeInOutCubic(segment(c, 0.45, 0.76));
  const truck = roadPointAt(roadS, g);
  const anchorY = height * 0.46;
  const cameraY = Math.max(0, truck.y - anchorY);
  const roadCopy = fadeWindow(c, 0.52, 0.56, 0.77, 0.8);
  const southFrac = southStartFraction(g);
  const southProgress = roadS <= southFrac ? 0 : (roadS - southFrac) / (1 - southFrac);
  const milestonesShown = roadS <= southFrac ? 0 : Math.min(4, 1 + Math.floor(southProgress * 4));
  const kmToPort = Math.round(ROUTE_KM * (1 - segment(c, 0.13, 0.78)));

  // Chapter 04 · port & sea
  const seaReveal = easeInOutCubic(segment(c, 0.76, 0.82));
  const shipScale = Number(lerp(2.6, 1, easeOutCubic(segment(c, 0.8, 0.92))).toFixed(3));
  const seaHeadline = segment(c, 0.83, 0.87);
  const seaHeadlineLift = easeInOutCubic(segment(c, 0.9, 0.93));
  const calloutsShown = Math.min(4, Math.floor(segment(c, 0.915, 0.985) * 4.999));
  const outro = segment(c, 0.97, 1);

  return {
    chapter: activeChapterIndex(c),
    containerLift,
    spreaderLift: containerLift + retract,
    containerLanded,
    docsChecked,
    dockCopy,
    groundFrac: groundWithFlood,
    truckX,
    wheelDeg,
    marqueeX,
    deskCopy,
    trackProgress,
    activeService,
    roadOpacity,
    sideTruckOpacity,
    truck,
    cameraY,
    roadCopy,
    milestonesShown,
    kmToPort,
    seaReveal,
    shipScale,
    seaHeadline,
    seaHeadlineLift,
    calloutsShown,
    outro,
  };
}

/* ------------------------------------------------------------------ */
/* Content (copy reflects shipped features only)                       */
/* ------------------------------------------------------------------ */

export interface DockDocument {
  code: string;
  name: string;
}

export const DOCK_DOCUMENTS: readonly DockDocument[] = [
  { code: 'INV', name: 'Commercial invoice' },
  { code: 'P/L', name: 'Packing list' },
  { code: 'LC', name: 'Letter of credit' },
  { code: 'B/L', name: 'Bill of lading' },
  { code: 'UD', name: 'Utilization declaration' },
] as const;

export type DeskServiceIcon = 'scan' | 'review' | 'rules' | 'ledger' | 'alerts' | 'pack';

export interface DeskService {
  icon: DeskServiceIcon;
  title: string;
  body: string;
}

export const DESK_SERVICES: readonly DeskService[] = [
  {
    icon: 'scan',
    title: 'Upload & OCR',
    body: 'Invoice, packing list, LC, B/L and UD in English and বাংলা — PDF or a phone photo.',
  },
  {
    icon: 'review',
    title: 'Review Studio',
    body: 'Every extracted value beside its source page. Nothing is checked until a person confirms it.',
  },
  {
    icon: 'rules',
    title: '28 rule checks',
    body: 'R01–R28 cross-check currency, amounts, dates, parties, quantities, cartons and weights.',
  },
  {
    icon: 'ledger',
    title: 'LC & UD balances',
    body: 'Remaining LC value, tolerance band and bonded fabric use, updated with every shipment.',
  },
  {
    icon: 'alerts',
    title: 'Deadline alerts',
    body: 'A 09:00 Asia/Dhaka digest before LC expiry, latest shipment date or UD deadlines.',
  },
  {
    icon: 'pack',
    title: 'A4 Bank Pack',
    body: 'A clean submission summary for your bank or C&F agent once discrepancies are cleared.',
  },
] as const;

export interface RoadMilestone {
  tag: string;
  title: string;
  body: string;
  rules: string;
}

export const ROAD_MILESTONES: readonly RoadMilestone[] = [
  {
    tag: 'LC opened',
    title: 'Terms read once, tracked daily',
    body: 'Amount, currency, tolerance, latest shipment date and expiry come straight from the LC.',
    rules: 'R01–R06',
  },
  {
    tag: 'Ex-factory',
    title: 'Invoice meets packing list',
    body: 'Quantities, PO numbers, consignee, carton totals and weights agree before the truck leaves.',
    rules: 'R12–R20',
  },
  {
    tag: 'Parties & terms',
    title: 'Names match the LC',
    body: 'Beneficiary, applicant, LC number, Incoterm and partial-shipment terms checked word for word.',
    rules: 'R07–R11 · R23',
  },
  {
    tag: 'B/L & UD',
    title: 'Shipping papers close the loop',
    body: 'Bill of lading and UD reconciled with the LC and invoice before presentation.',
    rules: 'R24–R28',
  },
] as const;

export interface SeaCallout {
  title: string;
  body: string;
}

export const SEA_CALLOUTS: readonly SeaCallout[] = [
  {
    title: 'Human-confirmed only',
    body: 'AI drafts the fields; your coordinator confirms before any rule runs.',
  },
  {
    title: 'Same input, same result',
    body: 'Deterministic rules with the reason and the fix for every finding.',
  },
  {
    title: 'Your LCs stay yours',
    body: 'Row-level isolation per company and five-minute signed document links.',
  },
  {
    title: 'Ready before cut-off',
    body: 'Clear discrepancies at your desk, not at the bank counter.',
  },
] as const;
