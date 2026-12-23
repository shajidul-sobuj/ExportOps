import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { BrandTile } from '../../components/BrandMark';
import { COLORS, EASE_OUT, FONTS } from '../../theme';
import { BlurInText, easeOutProgress } from '../kit';
import { b } from '../timeline';

const BRAND_LEFT = 'Export';
const BRAND_RIGHT = 'Ops';
const KICKER = 'EXPORT COMPLIANCE · BANGLADESH RMG';

export const S1Logo: React.FC = () => {
  const frame = useCurrentFrame();

  // Beat 1: green dot appears (f14 -> f30)
  const dotAppear = easeOutProgress(frame, b(0.45), b(0.55));

  // Beat 1 -> 2.3: dot expands and morphs into the real BrandTile (f30 -> f69)
  const morphP = easeOutProgress(frame, b(1.0), b(1.3));

  // Beat 2.3 -> 3.1: tile shifts left as wordmark reveals (f69 -> f93)
  const shiftP = easeOutProgress(frame, b(2.3), b(0.85));

  // Beat 3.5 -> 4.3: micro-kicker rises cleanly underneath
  const kickerP = easeOutProgress(frame, b(3.6), b(0.7));

  // Gentle live camera push-in so held frames always breathe
  const cameraScale = interpolate(frame, [0, b(6)], [0.99, 1.032], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Dot -> BrandTile geometry
  const tileTargetSize = 180;
  const currentSize = interpolate(morphP, [0, 1], [36, tileTargetSize]);
  const currentRadius = interpolate(morphP, [0, 1], [999, Math.round(tileTargetSize * 0.22)]);
  const dotOpacity = interpolate(morphP, [0.15, 0.65], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const tileOpacity = interpolate(morphP, [0.25, 0.8], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Horizontal slot for centered lockup: starts centered, glides left to make room for ExportOps
  const wordWidth = interpolate(shiftP, [0, 1], [0, 848]);
  const lockupGap = interpolate(shiftP, [0, 1], [0, 42]);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.canvas,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      {/* Subtle architectural hairline border */}
      <div
        style={{
          position: 'absolute',
          inset: 36,
          border: `2px solid ${COLORS.border}`,
          borderRadius: 28,
          pointerEvents: 'none',
        }}
      />

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          transform: `scale(${cameraScale.toFixed(4)})`,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: lockupGap,
            height: 200,
          }}
        >
          {/* Dot morphing into BrandTile */}
          <div
            style={{
              position: 'relative',
              width: currentSize,
              height: currentSize,
              borderRadius: currentRadius,
              transform: `scale(${interpolate(dotAppear, [0, 1], [0, 1]).toFixed(3)})`,
              opacity: dotAppear,
              overflow: 'hidden',
              flexShrink: 0,
            }}
          >
            {/* Solid brand green dot phase */}
            {dotOpacity > 0.01 && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: currentRadius,
                  backgroundColor: COLORS.brand,
                  opacity: dotOpacity,
                }}
              />
            )}

            {/* Real BrandTile mark */}
            {tileOpacity > 0.01 && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: tileOpacity,
                  transform: `scale(${interpolate(morphP, [0.25, 1], [0.72, 1], {
                    extrapolateLeft: 'clamp',
                    extrapolateRight: 'clamp',
                    easing: EASE_OUT,
                  }).toFixed(3)})`,
                }}
              >
                <BrandTile size={tileTargetSize} />
              </div>
            )}
          </div>

          {/* ExportOps wordmark — letters blur-in left->right (~2 frames per letter) */}
          <div
            style={{
              width: wordWidth,
              overflow: 'visible',
              display: 'flex',
              alignItems: 'center',
              whiteSpace: 'nowrap',
            }}
          >
            {frame >= b(2.4) && (
              <BlurInText
                frame={frame}
                startFrame={b(2.5)}
                staggerFrames={2}
                letterDuration={12}
                maxBlur={16}
                offsetY={8}
                fontSize={164}
                letterSpacing="-0.035em"
                segments={[
                  {
                    text: BRAND_LEFT,
                    color: COLORS.textPrimary,
                    fontFamily: FONTS.display,
                    fontWeight: 800,
                  },
                  {
                    text: BRAND_RIGHT,
                    color: COLORS.brand,
                    fontFamily: FONTS.display,
                    fontWeight: 800,
                  },
                ]}
              />
            )}
          </div>
        </div>

        {/* Crisp institutional sub-kicker */}
        <div
          style={{
            marginTop: 42,
            fontFamily: FONTS.mono,
            fontSize: 26,
            fontWeight: 600,
            letterSpacing: '0.16em',
            color: COLORS.textSecondary,
            opacity: kickerP,
            transform: `translateY(${((1 - kickerP) * 12).toFixed(2)}px)`,
          }}
        >
          {KICKER}
        </div>
      </div>
    </AbsoluteFill>
  );
};
