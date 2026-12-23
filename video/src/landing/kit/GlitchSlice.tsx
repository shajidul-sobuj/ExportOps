import React from 'react';
import { COLORS } from '../../theme';

export interface GlitchSliceProps {
  frame: number;
  triggerFrame: number;
  duration?: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}

const SLICE_BANDS = [
  { top: 0, bottom: 26, shift: -18 },
  { top: 26, bottom: 52, shift: 22 },
  { top: 52, bottom: 76, shift: -14 },
  { top: 76, bottom: 100, shift: 16 },
];

/**
 * Editorial red slice-glitch on a beat.
 * Active for `duration` frames (default 10 frames at 60 fps), then snaps completely clean.
 */
export const GlitchSlice: React.FC<GlitchSliceProps> = ({
  frame,
  triggerFrame,
  duration = 10,
  children,
  style,
}) => {
  const dt = frame - triggerFrame;
  const isGlitching = dt >= 0 && dt < duration;

  if (!isGlitching) {
    return <div style={{ position: 'relative', ...style }}>{children}</div>;
  }

  // Deterministic stepped decay (no Math.random — Remotion requires frame determinism!)
  const decay = 1 - dt / duration;
  const flip = dt % 2 === 0 ? 1 : -0.75;

  return (
    <div style={{ position: 'relative', ...style }}>
      {/* Base layer dimmed slightly */}
      <div style={{ opacity: 0.25 }}>{children}</div>

      {/* Sliced copies */}
      {SLICE_BANDS.map((band, idx) => {
        const dx = band.shift * flip * decay * (idx % 2 === 0 ? 1 : -1);
        return (
          <div
            key={idx}
            style={{
              position: 'absolute',
              inset: 0,
              clipPath: `inset(${band.top}% 0% ${100 - band.bottom}% 0%)`,
              transform: `translateX(${dx.toFixed(1)}px)`,
              pointerEvents: 'none',
            }}
          >
            {children}
          </div>
        );
      })}

      {/* Sharp horizontal red editorial cut bars (no neon glow) */}
      <div
        style={{
          position: 'absolute',
          left: -16,
          right: -16,
          top: `${24 + (dt * 7) % 44}%`,
          height: 3,
          backgroundColor: COLORS.error,
          opacity: 0.9 * decay,
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: -8,
          right: -8,
          top: `${62 - (dt * 5) % 28}%`,
          height: 2,
          backgroundColor: COLORS.error,
          opacity: 0.7 * decay,
          pointerEvents: 'none',
        }}
      />
    </div>
  );
};
