import { Easing, interpolate } from 'remotion';

export const COLORS = {
  canvas: '#0c1814',
  surface: '#10261D',
  surfaceAlt: '#0F1D18',
  border: '#1A2A24',
  borderStrong: '#2C5A45',
  textPrimary: '#FFFFFF',
  textSecondary: '#B8C7BF',
  brand: '#41B784',
  brandDeep: '#165144',
  brandTile: '#1E6A59',
  sage: '#D2E3AA',
  error: '#F87171',
  errorSurface: '#271417',
  errorBorder: '#6E2A30',
  warn: '#FBBF24',
  warnSurface: '#261F10',
  warnBorder: '#6B5217',
} as const;

export const FONTS = {
  display: "'Bricolage Grotesque Variable', 'Bricolage Grotesque', sans-serif",
  serif: "'Instrument Serif', Georgia, serif",
  sans: "'Inter Variable', 'Inter', sans-serif",
  mono: "'JetBrains Mono Variable', 'JetBrains Mono', monospace",
  bengali: "'Noto Sans Bengali Variable', 'Noto Sans Bengali', sans-serif",
} as const;

export const EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1);

/**
 * Standard institutional entrance helper (8-14 frame smooth ease-out, subtle y-offset & opacity).
 */
export function entrance(
  frame: number,
  startFrame: number,
  duration = 12,
  offsetY = 18,
): { opacity: number; transform: string; progress: number } {
  const progress = interpolate(frame, [startFrame, startFrame + duration], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT,
  });

  const y = interpolate(progress, [0, 1], [offsetY, 0]);
  return {
    opacity: progress,
    transform: `translateY(${y.toFixed(2)}px)`,
    progress,
  };
}

/**
 * Horizontal slide-in entrance helper (for issue cards & panels).
 */
export function slideInX(
  frame: number,
  startFrame: number,
  duration = 12,
  offsetX = 36,
): { opacity: number; transform: string; progress: number } {
  const progress = interpolate(frame, [startFrame, startFrame + duration], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT,
  });

  const x = interpolate(progress, [0, 1], [offsetX, 0]);
  return {
    opacity: progress,
    transform: `translateX(${x.toFixed(2)}px)`,
    progress,
  };
}
