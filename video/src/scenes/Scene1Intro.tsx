import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { beat } from '../beats';
import { BrandTile, SceneStage } from '../components/BrandMark';
import { COLORS, EASE_OUT, entrance, FONTS } from '../theme';

const WORDMARK = 'ExportOps';

export const Scene1Intro: React.FC = () => {
  const frame = useCurrentFrame();

  // Beat 1 (f=0): Logo tile scales in cleanly over 12 frames
  const logoProgress = interpolate(frame, [beat(1), beat(1) + 12], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT,
  });
  const logoScale = interpolate(logoProgress, [0, 1], [0.8, 1]);

  // Wordmark types in cleanly from f=10 to f=46 (36 frames, 4 frames per char)
  const typedCount = Math.min(
    WORDMARK.length,
    Math.max(0, Math.floor(interpolate(frame, [10, 46], [0, WORDMARK.length + 0.2], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }))),
  );
  const typedText = WORDMARK.slice(0, typedCount);
  const exportPart = typedText.slice(0, Math.min(typedText.length, 6));
  const opsPart = typedText.length > 6 ? typedText.slice(6) : '';
  const showCursor = frame >= 8 && frame < 52;

  // Beat 5 (f=60, start of Bar 2): "AI reads. Rules judge."
  const tagline = entrance(frame, beat(5), 12, 20);
  const dividerWidth = interpolate(frame, [beat(5), beat(5) + 14], [0, 160], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT,
  });

  return (
    <SceneStage>
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 36,
        }}
      >
        {/* Logo tile + typed wordmark */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 28,
          }}
        >
          <div
            style={{
              opacity: logoProgress,
              transform: `scale(${logoScale.toFixed(4)})`,
            }}
          >
            <BrandTile size={112} />
          </div>

          <div
            style={{
              fontFamily: FONTS.display,
              fontSize: 96,
              fontWeight: 700,
              letterSpacing: '-0.03em',
              lineHeight: 1,
              display: 'flex',
              alignItems: 'center',
              minWidth: 470,
            }}
          >
            <span style={{ color: COLORS.textPrimary }}>{exportPart}</span>
            <span style={{ color: COLORS.brand }}>{opsPart}</span>
            {showCursor && (
              <span
                style={{
                  display: 'inline-block',
                  width: 5,
                  height: 80,
                  marginLeft: 6,
                  backgroundColor: COLORS.brand,
                  borderRadius: 2,
                }}
              />
            )}
          </div>
        </div>

        {/* Hairline divider */}
        <div
          style={{
            width: dividerWidth,
            height: 2,
            backgroundColor: COLORS.borderStrong,
          }}
        />

        {/* Beat 5 tagline: AI reads. Rules judge. */}
        <div
          style={{
            opacity: tagline.opacity,
            transform: tagline.transform,
            display: 'flex',
            alignItems: 'baseline',
            gap: 18,
          }}
        >
          <span
            style={{
              fontFamily: FONTS.display,
              fontSize: 56,
              fontWeight: 700,
              letterSpacing: '-0.02em',
              color: COLORS.textPrimary,
            }}
          >
            AI reads.
          </span>
          <span
            style={{
              fontFamily: FONTS.serif,
              fontStyle: 'italic',
              fontSize: 64,
              fontWeight: 400,
              color: COLORS.brand,
              letterSpacing: '-0.01em',
            }}
          >
            Rules judge.
          </span>
        </div>
      </div>
    </SceneStage>
  );
};
