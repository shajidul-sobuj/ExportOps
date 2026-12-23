import { interpolate, spring } from 'remotion';
import { EASE_OUT } from '../../theme';
import { FPS } from '../timeline';

/**
 * Smooth ease-out progress 0 -> 1 over [start, start + duration].
 */
export function easeOutProgress(frame: number, start: number, duration: number): number {
  return interpolate(frame, [start, start + Math.max(1, duration)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT,
  });
}

/**
 * Overdamped spring (zero bounce) starting at `delay`.
 */
export function smoothSpring(frame: number, delay = 0, stiffness = 240, damping = 200): number {
  return spring({
    frame: Math.max(0, frame - delay),
    fps: FPS,
    config: { damping, stiffness, mass: 0.9 },
  });
}

/**
 * Shared exact pixel geometry for continuous cross-scene morphs (no cut).
 */
export const S4_HANDOFF = {
  // Position of R13 chip center in S4 (exact vertical center of Quantity rows in Invoice & PL cards)
  r13: { x: 960, y: 528 },
  // Position of R03 chip center in S4 (cleanly below the breached LC bar, zero overlap)
  r03: { x: 1610, y: 888 },
} as const;

export const S5_GRID = {
  cols: 7,
  rows: 4,
  left: 115,
  top: 168,
  cellW: 226,
  cellH: 136,
  gapX: 18,
  gapY: 18,
} as const;

export function ruleCellCenter(ruleIndex1Based: number): { x: number; y: number } {
  const idx = ruleIndex1Based - 1;
  const col = idx % S5_GRID.cols;
  const row = Math.floor(idx / S5_GRID.cols);
  return {
    x: S5_GRID.left + col * (S5_GRID.cellW + S5_GRID.gapX) + S5_GRID.cellW / 2,
    y: S5_GRID.top + row * (S5_GRID.cellH + S5_GRID.gapY) + S5_GRID.cellH / 2,
  };
}
