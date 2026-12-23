import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { COLORS, EASE_OUT, FONTS } from '../theme';

export interface CaptionBandProps {
  step: string;
  en: string;
  bn: string;
}

const BLUR_IN_FRAMES = 14;

export const CaptionBand: React.FC<CaptionBandProps> = ({ step, en, bn }) => {
  const frame = useCurrentFrame();

  const tagProgress = interpolate(frame, [0, BLUR_IN_FRAMES], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT,
  });

  const enProgress = interpolate(frame, [0, BLUR_IN_FRAMES], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT,
  });

  const bnProgress = interpolate(frame, [2, 2 + BLUR_IN_FRAMES], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT,
  });

  const enBlur = (1 - enProgress) * 10;
  const bnBlur = (1 - bnProgress) * 10;

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: 170,
        padding: '0 64px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxSizing: 'border-box',
        backgroundColor: COLORS.canvas,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 1792,
          display: 'flex',
          alignItems: 'center',
          gap: 32,
        }}
      >
        {/* Monospace step tag */}
        <div
          style={{
            flexShrink: 0,
            padding: '12px 22px',
            borderRadius: 14,
            backgroundColor: COLORS.surface,
            border: `2px solid ${COLORS.borderStrong}`,
            fontFamily: FONTS.mono,
            fontSize: 26,
            fontWeight: 700,
            letterSpacing: '0.06em',
            color: COLORS.sage,
            fontVariantNumeric: 'tabular-nums',
            lineHeight: 1,
            opacity: tagProgress,
            transform: `translateY(${((1 - tagProgress) * 8).toFixed(2)}px)`,
          }}
        >
          {step}
        </div>

        {/* English + Bangla bilingual stack */}
        <div
          style={{
            flex: 1,
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          <div
            style={{
              fontFamily: FONTS.display,
              fontSize: 52,
              fontWeight: 700,
              letterSpacing: '-0.025em',
              lineHeight: 1.12,
              color: COLORS.textPrimary,
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
              opacity: enProgress,
              transform: `translateY(${((1 - enProgress) * 10).toFixed(2)}px)`,
              filter: enBlur > 0.15 ? `blur(${enBlur.toFixed(2)}px)` : undefined,
            }}
          >
            {en}
          </div>

          <div
            style={{
              fontFamily: FONTS.bengali,
              fontSize: 38,
              fontWeight: 600,
              lineHeight: 1.32,
              color: COLORS.brand,
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
              opacity: bnProgress,
              transform: `translateY(${((1 - bnProgress) * 10).toFixed(2)}px)`,
              filter: bnBlur > 0.15 ? `blur(${bnBlur.toFixed(2)}px)` : undefined,
            }}
          >
            {bn}
          </div>
        </div>
      </div>
    </div>
  );
};
