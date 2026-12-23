import React from 'react';
import { useCurrentFrame } from 'remotion';
import { easeOutProgress } from '../../landing/kit';

export interface MaskRiseProps {
  text: string;
  startFrame: number;
  /** Per-letter frame stagger (default 1). */
  stagger?: number;
  /** Frames each character takes to rise from the baseline (default 10). */
  letterDuration?: number;
  style?: React.CSSProperties;
}

/**
 * Per-letter rise from baseline inside overflow-hidden word masks.
 * Generous mask padding (compensated by negative margins) prevents clipping descenders
 * (g, j, p, q, y) and italic overhang while keeping exact typographic line metrics.
 * Do not use on Bengali/Indic text (never split Bangla per letter).
 */
export const MaskRise: React.FC<MaskRiseProps> = ({
  text,
  startFrame,
  stagger = 1,
  letterDuration = 10,
  style,
}) => {
  const frame = useCurrentFrame();
  const tokens = text.split(/(\s+)/);
  let charIndex = 0;

  return (
    <span
      style={{
        display: 'inline-flex',
        flexWrap: 'wrap',
        alignItems: 'baseline',
        fontVariantNumeric: 'tabular-nums',
        ...style,
      }}
    >
      {tokens.map((token, tokenIdx) => {
        if (!token) {
          return null;
        }
        if (/^\s+$/.test(token)) {
          // Advance char index for spaces so multi-word cadence breathes naturally
          charIndex += 1;
          return (
            <span key={`sp-${tokenIdx}`} style={{ whiteSpace: 'pre' }}>
              {token}
            </span>
          );
        }

        const chars = Array.from(token);
        return (
          <span
            key={`w-${tokenIdx}`}
            style={{
              display: 'inline-flex',
              alignItems: 'baseline',
              overflow: 'hidden',
              paddingTop: '0.1em',
              marginTop: '-0.1em',
              paddingBottom: '0.26em',
              marginBottom: '-0.26em',
              paddingLeft: '0.06em',
              marginLeft: '-0.06em',
              paddingRight: '0.12em',
              marginRight: '-0.12em',
              verticalAlign: 'baseline',
            }}
          >
            {chars.map((char, i) => {
              const localStart = startFrame + charIndex * stagger;
              charIndex += 1;
              const p = easeOutProgress(frame, localStart, letterDuration);
              const translateY = (1 - p) * 130;
              const opacity = p <= 0.001 ? 0 : Math.min(1, p * 5);

              return (
                <span
                  key={`c-${i}`}
                  style={{
                    display: 'inline-block',
                    transform: `translateY(${translateY.toFixed(2)}%)`,
                    opacity,
                    whiteSpace: 'pre',
                  }}
                >
                  {char}
                </span>
              );
            })}
          </span>
        );
      })}
    </span>
  );
};
