import React from 'react';
import { interpolate } from 'remotion';
import { BrandTile } from '../../components/BrandMark';
import { COLORS, EASE_OUT, FONTS } from '../../theme';
import { BlurInText } from './BlurInText';

export interface BrandLockupProps {
  frame: number;
  tileSize?: number;
  wordFontSize?: number;
  wordStartFrame?: number;
  glintStartFrame?: number;
  glintDuration?: number;
  showWordmark?: boolean;
  gap?: number;
}

export const BrandLockup: React.FC<BrandLockupProps> = ({
  frame,
  tileSize = 92,
  wordFontSize = 72,
  wordStartFrame = 0,
  glintStartFrame,
  glintDuration = 22,
  showWordmark = true,
  gap = 24,
}) => {
  const glintProgress =
    glintStartFrame !== undefined
      ? interpolate(frame, [glintStartFrame, glintStartFrame + glintDuration], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: EASE_OUT,
        })
      : -1;

  const showGlint = glintProgress > 0.01 && glintProgress < 0.99;
  const glintX = interpolate(glintProgress, [0, 1], [-tileSize * 1.4, tileSize * 1.5]);
  const tileRadius = Math.round(tileSize * 0.22);

  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap,
      }}
    >
      <div
        style={{
          position: 'relative',
          width: tileSize,
          height: tileSize,
          borderRadius: tileRadius,
          overflow: 'hidden',
          flexShrink: 0,
        }}
      >
        <BrandTile size={tileSize} />
        {/* Crisp flat diagonal specular glint (clipped to tile, zero blur blob) */}
        {showGlint && (
          <div
            style={{
              position: 'absolute',
              top: -tileSize * 0.4,
              bottom: -tileSize * 0.4,
              width: Math.round(tileSize * 0.34),
              left: glintX,
              backgroundColor: 'rgba(255, 255, 255, 0.36)',
              transform: 'rotate(24deg)',
              pointerEvents: 'none',
            }}
          />
        )}
      </div>

      {showWordmark && (
        <BlurInText
          frame={frame}
          startFrame={wordStartFrame}
          staggerFrames={2}
          letterDuration={12}
          fontSize={wordFontSize}
          letterSpacing="-0.035em"
          segments={[
            {
              text: 'Export',
              color: COLORS.textPrimary,
              fontFamily: FONTS.display,
              fontWeight: 800,
            },
            {
              text: 'Ops',
              color: COLORS.brand,
              fontFamily: FONTS.display,
              fontWeight: 800,
            },
          ]}
        />
      )}
    </div>
  );
};
