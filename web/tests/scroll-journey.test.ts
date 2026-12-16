import { describe, expect, it } from 'vitest';
import {
  FREIGHT_PILLARS,
  HIGHWAY_MILESTONES,
  VESSEL_CALLOUTS,
  clamp01,
  computeFreightDriveState,
  computeHighwayCorridorState,
  computeVesselStageState,
} from '@/lib/landing/scroll-journey';

describe('ScrollFreightJourney pure motion math & content', () => {
  it('clamps progress safely across NaN, negative, and > 1 inputs', () => {
    expect(clamp01(-0.5)).toBe(0);
    expect(clamp01(1.8)).toBe(1);
    expect(clamp01(Number.NaN)).toBe(0);
    expect(clamp01(0.42)).toBe(0.42);
  });

  it('advances Act 1 horizontal truck, wheel rotation, parallax, and active pillar smoothly', () => {
    const start = computeFreightDriveState(0, false);
    const mid = computeFreightDriveState(0.5, false);
    const end = computeFreightDriveState(1, false);

    expect(start.truckOffsetPct).toBeLessThan(mid.truckOffsetPct);
    expect(mid.truckOffsetPct).toBeLessThan(end.truckOffsetPct);
    expect(start.wheelDeg).toBe(0);
    expect(end.wheelDeg).toBe(540);
    expect(start.activePillarIndex).toBe(0);
    expect(end.activePillarIndex).toBe(3);

    // Reduced motion locks to a calm deterministic resting state regardless of scroll progress
    const rm0 = computeFreightDriveState(0, true);
    const rm1 = computeFreightDriveState(1, true);
    expect(rm0).toEqual(rm1);
  });

  it('advances Act 2 highway lane offset and locks under reduced motion', () => {
    const start = computeHighwayCorridorState(0, false);
    const end = computeHighwayCorridorState(1, false);
    expect(end.laneDashOffsetPx).toBeGreaterThan(start.laneDashOffsetPx);
    expect(end.activeMilestoneIndex).toBe(3);

    const rm = computeHighwayCorridorState(0.9, true);
    expect(rm.laneDashOffsetPx).toBe(0);
  });

  it('zooms Act 3 ocean vessel smoothly from 1.38x to 1.0x and locks at 1.0x under reduced motion', () => {
    const start = computeVesselStageState(0, false);
    const end = computeVesselStageState(1, false);
    expect(start.vesselScale).toBeCloseTo(1.38, 2);
    expect(end.vesselScale).toBeCloseTo(1.0, 2);

    const rm = computeVesselStageState(0, true);
    expect(rm.vesselScale).toBe(1);
    expect(rm.vesselTranslateYPx).toBe(0);
  });

  it('provides complete content arrays for all three acts', () => {
    expect(FREIGHT_PILLARS).toHaveLength(4);
    expect(HIGHWAY_MILESTONES).toHaveLength(4);
    expect(VESSEL_CALLOUTS).toHaveLength(5);
  });
});
