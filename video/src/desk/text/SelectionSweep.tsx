import React from 'react';
import { useCurrentFrame } from 'remotion';
import { easeOutProgress } from '../../landing/kit';
import { COLORS } from '../../theme';

export interface SelectionSweepProps {
  children: React.ReactNode;
  /** Frame when the highlight box begins sweeping left -> right. */
  sweepStart: number;
  /** Frames for the highlight box to sweep left -> right (default 8). */
  sweepDuration?: number;
  /** Frames the full highlight box holds before retracting (default 2). */
  holdDuration?: number;
  /** Whether the box retracts left -> right after covering the text (default true). */
  retract?: boolean;
  /** Frames for the highlight box to retract left -> right (default 8). */
  retractDuration?: number;
  /** Base text color when not covered by the highlight box. */
  baseColor?: string;
  /** Text color while covered by the highlight box (default COLORS.canvas). */
  coveredColor?: string;
  /** Highlight box background color (default COLORS.brand). */
  highlightColor?: string;
  /** Horizontal bleed of the highlight box in px (default 10). */
  padX?: number;
  /** Vertical bleed of the highlight box in px (default 4). */
  padY?: number;
  /** Border radius of the highlight box in px (default 8). */
  radius?: number;
  style?: React.CSSProperties;
}

/**
 * Brand selection-highlight box sweeping behind children with a pixel-accurate text color flip
 * wherever the box covers the text. Children should inherit `color` (not hardcode inline color).
 */
export const SelectionSweep: React.FC<SelectionSweepProps> = ({
  children,
  sweepStart,
  sweepDuration = 8,
  holdDuration = 2,
  retract = true,
  retractDuration = 8,
  baseColor,
  coveredColor = COLORS.canvas,
  highlightColor = COLORS.brand,
  padX = 10,
  padY = 4,
  radius = 8,
  style,
}) => {
  const frame = useCurrentFrame();

  const rightP = easeOutProgress(frame, sweepStart, sweepDuration);
  const retractStart = sweepStart + sweepDuration + holdDuration;
  const leftP = retract ? easeOutProgress(frame, retractStart, retractDuration) : 0;

  const rightPct = rightP * 100;
  const leftPct = leftP * 100;
  const hasCoverage = rightPct - leftPct > 0.2;

  const clipPath = `inset(0% ${(100 - rightPct).toFixed(3)}% 0% ${leftPct.toFixed(3)}%)`;

  return (
    <span
      style={{
        position: 'relative',
        display: 'inline-block',
        padding: `${padY}px ${padX}px`,
        margin: `${-padY}px ${-padX}px`,
        boxSizing: 'border-box',
        ...style,
      }}
    >
      {/* Base text layer */}
      <span
        style={{
          position: 'relative',
          zIndex: 1,
          display: 'inline-block',
          color: baseColor,
        }}
      >
        {children}
      </span>

      {/* Solid highlight box + inverted-color text overlay clipped to exact sweep span */}
      {hasCoverage && (
        <>
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 2,
              borderRadius: radius,
              backgroundColor: highlightColor,
              clipPath,
              pointerEvents: 'none',
            }}
          />
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 3,
              padding: `${padY}px ${padX}px`,
              boxSizing: 'border-box',
              color: coveredColor,
              clipPath,
              pointerEvents: 'none',
            }}
          >
            {children}
          </span>
        </>
      )}
    </span>
  );
};
