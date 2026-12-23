export const BPM = 120;
export const FPS = 30;
export const FRAMES_PER_BEAT = 15; // (60 / 120) * 30
export const BEATS_PER_BAR = 4;
export const FRAMES_PER_BAR = FRAMES_PER_BEAT * BEATS_PER_BAR; // 60
export const TOTAL_BARS = 24;
export const TOTAL_FRAMES = TOTAL_BARS * FRAMES_PER_BAR; // 1440 (48s)

/**
 * Convert a 1-indexed musical beat number into a 0-indexed frame number.
 * beat(1) === 0 (Bar 1, Beat 1)
 * beat(5) === 60 (Bar 2, Beat 1)
 */
export function beat(n: number): number {
  return Math.round((n - 1) * FRAMES_PER_BEAT);
}

/**
 * Convert a 1-indexed musical bar number into a 0-indexed frame number.
 * bar(1) === 0, bar(3) === 120, bar(9) === 480, bar(25) === 1440
 */
export function bar(b: number): number {
  return Math.round((b - 1) * FRAMES_PER_BAR);
}

/**
 * Duration in frames for a given number of bars.
 */
export function bars(count: number): number {
  return Math.round(count * FRAMES_PER_BAR);
}
