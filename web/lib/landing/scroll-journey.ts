/**
 * Pure scroll-progress math and content definitions for ExportOps's 3-act
 * freight-to-vessel landing scrollytelling experience (`ScrollFreightJourney`).
 *
 * Every function is pure and deterministic so animations stay smooth at 60fps,
 * degrade cleanly to resting states under `prefers-reduced-motion: reduce`,
 * and can be unit-tested without a browser.
 */

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function lerp(start: number, end: number, t: number): number {
  return start + (end - start) * clamp01(t);
}

/** Smooth cubic ease-out for gentle deceleration without sudden jumps. */
export function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

/**
 * Computes Act 1 (horizontal freight drive) transform values from normalized progress [0..1].
 */
export function computeFreightDriveState(progress: number, reducedMotion: boolean) {
  const p = reducedMotion ? 0.55 : clamp01(progress);
  const eased = easeOutCubic(p);

  // Truck glides horizontally from left (-8%) to center-right (+46%) across the tarmac horizon
  const truckOffsetPct = Number(lerp(-6, 44, eased).toFixed(2));
  // Subtle opposite parallax on the giant background ghost typography
  const watermarkShiftPct = Number(lerp(4, -14, p).toFixed(2));
  // Wheel rotation in degrees proportional to distance traveled
  const wheelDeg = Math.round(eased * 540);
  // Telemetry speed ramps up smoothly along the corridor (00 -> 36 KM/H)
  const speedKmh = reducedMotion ? 28 : Math.round(lerp(0, 36, Math.sin(p * Math.PI * 0.85)));
  // Highlighted workflow pillar index (0..3)
  const activePillarIndex = Math.min(3, Math.floor(p * 4));

  return {
    truckOffsetPct,
    watermarkShiftPct,
    wheelDeg,
    speedKmh,
    activePillarIndex,
  };
}

/**
 * Computes Act 2 (vertical center highway corridor) transform values from normalized progress [0..1].
 */
export function computeHighwayCorridorState(progress: number, reducedMotion: boolean) {
  const p = reducedMotion ? 0.5 : clamp01(progress);
  // Subtle vertical road-dash motion as the pinned truck travels downward
  const laneDashOffsetPx = reducedMotion ? 0 : Math.round(p * 320);
  const activeMilestoneIndex = Math.min(3, Math.floor(p * 4));
  const speedKmh = reducedMotion ? 24 : Math.round(lerp(18, 34, p));

  return {
    laneDashOffsetPx,
    activeMilestoneIndex,
    speedKmh,
  };
}

/**
 * Computes Act 3 (dock handover -> top-down ocean vessel zoom-out) from normalized progress [0..1].
 */
export function computeVesselStageState(progress: number, reducedMotion: boolean) {
  const p = reducedMotion ? 1 : clamp01(progress);
  const eased = easeOutCubic(p);
  // Smooth cinematic zoom-out from close-up on deck containers (1.38x) to full ocean view (1.0x)
  const vesselScale = Number(lerp(1.38, 1.0, eased).toFixed(3));
  // Subtle downward sail shift while zooming out
  const vesselTranslateYPx = Number(lerp(-24, 0, eased).toFixed(1));

  return {
    vesselScale,
    vesselTranslateYPx,
  };
}

export interface FreightPillar {
  step: string;
  title: string;
  summary: string;
}

export const FREIGHT_PILLARS: readonly FreightPillar[] = [
  {
    step: '01',
    title: 'Upload & OCR',
    summary:
      'Drop Commercial Invoice, Packing List, LC, B/L & UD scans in English and বাংলা — PDF or phone photo.',
  },
  {
    step: '02',
    title: 'Review Studio',
    summary:
      'Verify every extracted value beside the original page with live bounding-box highlights before saving.',
  },
  {
    step: '03',
    title: '28 Rule Checks',
    summary:
      'Deterministic checks R01–R28 catch LC overdraws, weight errors, expired dates, and carton mismatches.',
  },
  {
    step: '04',
    title: 'A4 Bank Pack',
    summary:
      'Clear discrepancies early and export a clean bank submission summary for your bank or C&F agent.',
  },
] as const;

export interface HighwayMilestone {
  id: string;
  tag: string;
  title: string;
  body: string;
}

export const HIGHWAY_MILESTONES: readonly HighwayMilestone[] = [
  {
    id: 'ocr-bengali',
    tag: 'CHECKPOINT 01',
    title: 'English & বাংলা OCR built for RMG scans',
    body: 'Tesseract (eng+ben) and Gemini preserve Bengali party names verbatim in Unicode while normalizing Bengali numerals for arithmetic checks.',
  },
  {
    id: 'rules-engine',
    tag: 'CHECKPOINT 02',
    title: '28 deterministic rules, zero guesswork',
    body: 'The same confirmed documents always produce the same pass or fail result — with exact UCP/LC citations and step-by-step fix guidance.',
  },
  {
    id: 'bondiq-ledger',
    tag: 'CHECKPOINT 03',
    title: 'Live BondIQ LC & UD balance tracking',
    body: 'Track remaining LC balance, tolerance ceilings, and bonded fabric utilization automatically before factory cut-off.',
  },
  {
    id: 'dhaka-alerts',
    tag: 'CHECKPOINT 04',
    title: '09:00 Asia/Dhaka deadline digests',
    body: 'Daily email digests and real-time in-app alerts warn your commercial desk before LC expiry, latest ship date, or UD deadlines.',
  },
] as const;

export interface VesselCallout {
  id: string;
  position: 'top-left' | 'top-right' | 'mid-left' | 'mid-right' | 'bottom-center';
  title: string;
  body: string;
}

export const VESSEL_CALLOUTS: readonly VesselCallout[] = [
  {
    id: 'human-confirmed',
    position: 'top-left',
    title: 'Human-Confirmed Only',
    body: 'AI extracts structured drafts; nothing enters compliance checks until your coordinator confirms.',
  },
  {
    id: 'audit-ready',
    position: 'top-right',
    title: '28 Auditable Rules',
    body: 'Every invoice, packing list, LC, B/L & UD cross-checked before the bank counter.',
  },
  {
    id: 'bondiq-control',
    position: 'mid-left',
    title: 'BondIQ LC & UD Control',
    body: 'Live remaining LC balances, tolerance checks, and bonded ledger balances in one tower.',
  },
  {
    id: 'rls-isolation',
    position: 'mid-right',
    title: 'Row-Level Isolation',
    body: 'Per-company PostgreSQL RLS, 5-minute signed URLs, and zero AI training on your files.',
  },
  {
    id: 'bank-submission',
    position: 'bottom-center',
    title: 'Ready Before Vessel Cut-Off',
    body: 'Resolve every discrepancy in minutes and export your clean A4 Bank Submission Pack PDF.',
  },
] as const;
