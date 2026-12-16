import { describe, expect, it } from 'vitest';
import {
  DESK_SERVICES,
  DOCK_DOCUMENTS,
  FILM_CHAPTERS,
  ROAD_MILESTONES,
  SEA_CALLOUTS,
  activeChapterIndex,
  clamp01,
  computeFilmFrame,
  fadeWindow,
  roadGeometry,
  roadPathD,
  roadPointAt,
  segment,
  southStartFraction,
} from '@/lib/landing/scroll-journey';

const W = 1440;
const H = 836;

describe('scroll film timeline math', () => {
  it('clamps and segments progress safely', () => {
    expect(clamp01(-0.5)).toBe(0);
    expect(clamp01(1.8)).toBe(1);
    expect(clamp01(Number.NaN)).toBe(0);
    expect(segment(0.5, 0.4, 0.6)).toBeCloseTo(0.5);
    expect(segment(0.1, 0.4, 0.6)).toBe(0);
    expect(segment(0.9, 0.4, 0.6)).toBe(1);
    expect(fadeWindow(0.5, 0.2, 0.3, 0.7, 0.8)).toBe(1);
    expect(fadeWindow(0.9, 0.2, 0.3, 0.7, 0.8)).toBe(0);
  });

  it('chapters tile the whole timeline in order', () => {
    expect(FILM_CHAPTERS[0].start).toBe(0);
    expect(FILM_CHAPTERS[FILM_CHAPTERS.length - 1].end).toBe(1);
    for (let i = 1; i < FILM_CHAPTERS.length; i++) {
      expect(FILM_CHAPTERS[i].start).toBe(FILM_CHAPTERS[i - 1].end);
    }
    expect(activeChapterIndex(0)).toBe(0);
    expect(activeChapterIndex(0.3)).toBe(1);
    expect(activeChapterIndex(0.6)).toBe(2);
    expect(activeChapterIndex(1)).toBe(3);
  });

  it('road path runs east, turns, then runs south continuously', () => {
    const g = roadGeometry(W, H);
    expect(roadPathD(g).startsWith(`M ${g.startX} ${g.y0}`)).toBe(true);
    expect(roadPointAt(0, g)).toEqual({ x: g.startX, y: g.y0, angle: 0 });
    const end = roadPointAt(1, g);
    expect(end.x).toBe(g.centerX);
    expect(end.angle).toBe(90);
    const turn = southStartFraction(g);
    const before = roadPointAt(turn - 1e-6, g);
    const after = roadPointAt(turn + 1e-6, g);
    expect(Math.abs(before.x - after.x)).toBeLessThan(0.5);
    expect(Math.abs(before.y - after.y)).toBeLessThan(0.5);
    expect(before.angle).toBeCloseTo(90, 0);
    // Heading never goes backwards along the curve
    let prev = -1;
    for (let s = 0; s <= 1; s += 0.01) {
      const a = roadPointAt(s, g).angle;
      expect(a).toBeGreaterThanOrEqual(prev);
      prev = a;
    }
  });

  it('dock: the container lands on the trailer and the spreader retracts', () => {
    const start = computeFilmFrame(0, W, H);
    const landed = computeFilmFrame(0.09, W, H);
    const after = computeFilmFrame(0.14, W, H);
    expect(start.containerLift).toBe(1);
    expect(landed.containerLift).toBe(0);
    expect(landed.containerLanded).toBe(true);
    expect(landed.docsChecked).toBe(5);
    expect(after.spreaderLift).toBe(1);
    expect(after.containerLift).toBe(0);
  });

  it('desk: ground rises, truck drives forward and services advance', () => {
    const a = computeFilmFrame(0.13, W, H);
    const b = computeFilmFrame(0.3, W, H);
    const c = computeFilmFrame(0.395, W, H);
    expect(b.groundFrac).toBeGreaterThan(a.groundFrac);
    expect(b.truckX).toBeGreaterThan(a.truckX);
    expect(b.wheelDeg).toBeGreaterThan(a.wheelDeg);
    expect(c.activeService).toBe(DESK_SERVICES.length - 1);
    expect(c.trackProgress).toBe(1);
  });

  it('road: camera follows the truck south and milestones reveal in order', () => {
    const early = computeFilmFrame(0.47, W, H);
    const late = computeFilmFrame(0.75, W, H);
    expect(early.cameraY).toBe(0);
    expect(late.cameraY).toBeGreaterThan(0);
    expect(late.truck.y - late.cameraY).toBeCloseTo(H * 0.46, 0);
    expect(early.milestonesShown).toBe(0);
    expect(late.milestonesShown).toBe(4);
    expect(computeFilmFrame(0, W, H).kmToPort).toBe(248);
    expect(computeFilmFrame(0.8, W, H).kmToPort).toBe(0);
  });

  it('port: sea wipes in, ship zooms out to 1x and all callouts show', () => {
    const before = computeFilmFrame(0.7, W, H);
    const end = computeFilmFrame(1, W, H);
    expect(before.seaReveal).toBe(0);
    expect(end.seaReveal).toBe(1);
    expect(end.shipScale).toBe(1);
    expect(end.calloutsShown).toBe(SEA_CALLOUTS.length);
    expect(end.outro).toBe(1);
    expect(end.chapter).toBe(3);
  });

  it('ships complete content for every chapter', () => {
    expect(DOCK_DOCUMENTS.map((d) => d.code)).toEqual(['INV', 'P/L', 'LC', 'B/L', 'UD']);
    expect(DESK_SERVICES).toHaveLength(6);
    expect(ROAD_MILESTONES).toHaveLength(4);
    expect(SEA_CALLOUTS).toHaveLength(4);
  });
});
