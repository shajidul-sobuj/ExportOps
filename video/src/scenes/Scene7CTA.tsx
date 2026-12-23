import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { beat } from '../beats';
import { BrandTile, SceneStage } from '../components/BrandMark';
import { COLORS, EASE_OUT, entrance, FONTS } from '../theme';

export const Scene7CTA: React.FC = () => {
  const frame = useCurrentFrame();

  const brandAnim = entrance(frame, beat(1), 12, 16);
  const line1Anim = entrance(frame, beat(2), 12, 22);
  const line2Anim = entrance(frame, beat(4), 12, 22);
  const ctaAnim = entrance(frame, beat(6), 12, 18);
  const footerAnim = entrance(frame, beat(8), 12, 14);

  // Smooth fade-out on Bar 24 (local frames 180..240) synced with music outro fade
  const outroOpacity = interpolate(frame, [180, 236], [1, 0], {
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
          textAlign: 'center',
          opacity: outroOpacity,
        }}
      >
        {/* Top ExportOps lockup */}
        <div
          style={{
            opacity: brandAnim.opacity,
            transform: brandAnim.transform,
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            marginBottom: 44,
          }}
        >
          <BrandTile size={56} />
          <span
            style={{
              fontFamily: FONTS.display,
              fontSize: 36,
              fontWeight: 700,
              letterSpacing: '-0.025em',
              color: COLORS.textPrimary,
            }}
          >
            Export<span style={{ color: COLORS.brand }}>Ops</span>
          </span>
        </div>

        {/* Headline */}
        <div
          style={{
            opacity: line1Anim.opacity,
            transform: line1Anim.transform,
            fontFamily: FONTS.display,
            fontSize: 96,
            fontWeight: 700,
            letterSpacing: '-0.03em',
            lineHeight: 1.04,
            color: COLORS.textPrimary,
          }}
        >
          Catch LC errors
        </div>

        <div
          style={{
            opacity: line2Anim.opacity,
            transform: line2Anim.transform,
            fontFamily: FONTS.serif,
            fontStyle: 'italic',
            fontSize: 108,
            fontWeight: 400,
            lineHeight: 1.06,
            color: COLORS.brand,
            marginTop: 6,
          }}
        >
          before the bank does.
        </div>

        {/* CTA Button */}
        <div
          style={{
            opacity: ctaAnim.opacity,
            transform: ctaAnim.transform,
            marginTop: 54,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 14,
            backgroundColor: COLORS.brand,
            color: COLORS.canvas,
            padding: '22px 44px',
            borderRadius: 14,
            fontFamily: FONTS.display,
            fontSize: 28,
            fontWeight: 700,
            letterSpacing: '-0.01em',
          }}
        >
          <span>Start 30-day free pilot</span>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M5 12h14m-6-6 6 6-6 6"
              stroke={COLORS.canvas}
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        {/* Sub-caption */}
        <div
          style={{
            opacity: footerAnim.opacity,
            transform: footerAnim.transform,
            marginTop: 30,
            fontFamily: FONTS.mono,
            fontSize: 19,
            letterSpacing: '0.04em',
            color: COLORS.textSecondary,
          }}
        >
          Built for Bangladesh RMG exporters
        </div>
      </div>
    </SceneStage>
  );
};
