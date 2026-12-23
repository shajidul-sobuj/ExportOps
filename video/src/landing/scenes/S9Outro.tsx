import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { COLORS, EASE_OUT, FONTS } from '../../theme';
import { BrandLockup, DrawLine, easeOutProgress } from '../kit';
import { b } from '../timeline';

const HEADLINE_TOP = 'Catch LC errors';
const HEADLINE_ACCENT = 'before the bank does.';
const CTA_LABEL = 'Start 30-day free pilot';
const FOOTER_NOTE = 'Built for Bangladesh RMG exporters';

const SPEED_LINE_COUNT = 24;

export const S9Outro: React.FC = () => {
  const frame = useCurrentFrame();

  // Beat 0 -> 0.2: Single frame inversion flash (f0 -> f6)
  const isInverted = frame < 6;

  // Beat 0.15 -> 1.8: Radial speed lines around a drawing circle
  const circleDraw = easeOutProgress(frame, 4, b(1.3));
  const circleFade = interpolate(frame, [b(1.8), b(3.1)], [0.85, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const raysP = easeOutProgress(frame, 4, b(1.35));
  const raysOpacity = interpolate(frame, [4, 14, b(1.3), b(2.1)], [0, 0.85, 0.65, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Beat 0.8 -> 1.8: Logo settles dead-center in the drawing circle, then glides up as headline enters
  const logoP = easeOutProgress(frame, b(0.8), b(0.85));
  const logoLiftP = easeOutProgress(frame, b(1.65), b(0.8));
  const logoOffsetY = interpolate(logoLiftP, [0, 1], [236, 0]);

  // Beat 2.0 -> 3.4: Headline "Catch LC errors" / "before the bank does."
  const headTopP = easeOutProgress(frame, b(1.9), 16);
  const headAccentP = easeOutProgress(frame, b(2.35), 16);

  // Beat 3.3 -> 4.3: CTA pill + footer note
  const ctaP = easeOutProgress(frame, b(3.3), 16);
  const footerP = easeOutProgress(frame, b(3.75), 16);

  // Subtle sheen sweep across CTA during hold (keeps held frame alive, clear at poster frame 150)
  const ctaGlintP = easeOutProgress(frame, b(5.3), 24);
  const showCtaGlint = ctaGlintP > 0.01 && ctaGlintP < 0.99;

  // Final 1-beat fade-out with music (Beat 7.0 -> 8.0, frames 210 -> 240)
  const fadeOut = interpolate(frame, [b(7.0), b(8.0)], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Circle SVG path (r=132 centered at 230, 230 in a 460x460 box)
  const cx = 230;
  const cy = 230;
  const r = 132;
  const circlePath = `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r}`;

  const bg = isInverted ? COLORS.textPrimary : COLORS.canvas;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: bg,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      {/* Architectural frame */}
      <div
        style={{
          position: 'absolute',
          inset: 36,
          border: `2px solid ${isInverted ? '#CBD5CE' : COLORS.border}`,
          borderRadius: 28,
          pointerEvents: 'none',
          opacity: fadeOut,
        }}
      />

      {/* Radial speed lines + drawing circle around center-top logo focal point */}
      <svg
        width={1040}
        height={1040}
        viewBox="0 0 460 460"
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          transform: `translate(-50%, -50%) scale(${interpolate(logoP, [0, 1], [0.92, 1.06]).toFixed(3)})`,
          pointerEvents: 'none',
          opacity: fadeOut,
        }}
      >
        {/* Drawing circle */}
        <DrawLine
          d={circlePath}
          progress={circleDraw}
          stroke={isInverted ? COLORS.canvas : COLORS.borderStrong}
          strokeWidth={2}
          opacity={circleFade}
        />

        {/* 24 Radial speed lines */}
        {raysOpacity > 0.01 &&
          Array.from({ length: SPEED_LINE_COUNT }, (_, i) => {
            const angle = (i / SPEED_LINE_COUNT) * Math.PI * 2;
            const innerR = interpolate(raysP, [0, 1], [136, 174]);
            const outerR = interpolate(raysP, [0, 1], [156, 224]);
            const x1 = cx + Math.cos(angle) * innerR;
            const y1 = cy + Math.sin(angle) * innerR;
            const x2 = cx + Math.cos(angle) * outerR;
            const y2 = cy + Math.sin(angle) * outerR;
            const isMajor = i % 3 === 0;
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={isInverted ? COLORS.canvas : isMajor ? COLORS.brand : COLORS.borderStrong}
                strokeWidth={isMajor ? 2.1 : 1.3}
                strokeLinecap="round"
                opacity={raysOpacity}
              />
            );
          })}
      </svg>

      {/* Main Centered Outro Lockup */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          position: 'relative',
          zIndex: 5,
          opacity: isInverted ? 0 : fadeOut,
        }}
      >
        {/* Logo Lockup with glint */}
        <div
          style={{
            opacity: logoP,
            transform: `translateY(${(logoOffsetY + (1 - logoP) * 16).toFixed(1)}px) scale(${interpolate(logoP, [0, 1], [0.88, 1], { easing: EASE_OUT }).toFixed(3)})`,
          }}
        >
          <BrandLockup
            frame={frame}
            tileSize={108}
            wordFontSize={86}
            wordStartFrame={b(0.95)}
            glintStartFrame={b(2.3)}
            glintDuration={24}
            gap={26}
          />
        </div>

        {/* Two-line Editorial Headline (96px+) */}
        <div
          style={{
            marginTop: 48,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <div
            style={{
              fontFamily: FONTS.display,
              fontSize: 108,
              fontWeight: 800,
              letterSpacing: '-0.035em',
              lineHeight: 1.03,
              color: COLORS.textPrimary,
              opacity: headTopP,
              transform: `translateY(${((1 - headTopP) * 24).toFixed(1)}px)`,
            }}
          >
            {HEADLINE_TOP}
          </div>

          <div
            style={{
              fontFamily: FONTS.serif,
              fontStyle: 'italic',
              fontWeight: 400,
              fontSize: 124,
              letterSpacing: '-0.015em',
              lineHeight: 1.03,
              color: COLORS.brand,
              opacity: headAccentP,
              transform: `translateY(${((1 - headAccentP) * 24).toFixed(1)}px)`,
            }}
          >
            {HEADLINE_ACCENT}
          </div>
        </div>

        {/* CTA Pill (32px+ text) */}
        <div
          style={{
            marginTop: 52,
            opacity: ctaP,
            transform: `translateY(${((1 - ctaP) * 18).toFixed(1)}px) scale(${interpolate(ctaP, [0, 1], [0.94, 1]).toFixed(3)})`,
          }}
        >
          <div
            style={{
              position: 'relative',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 18,
              padding: '26px 56px',
              borderRadius: 999,
              backgroundColor: COLORS.brand,
              color: COLORS.canvas,
              fontFamily: FONTS.display,
              fontSize: 34,
              fontWeight: 800,
              letterSpacing: '-0.02em',
              overflow: 'hidden',
            }}
          >
            <span>{CTA_LABEL}</span>
            <svg width={30} height={30} viewBox="0 0 24 24" fill="none">
              <path
                d="M5 12H19M19 12L13 6M19 12L13 18"
                stroke={COLORS.canvas}
                strokeWidth={2.8}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>

            {/* Crisp diagonal sheen during hold */}
            {showCtaGlint && (
              <div
                style={{
                  position: 'absolute',
                  top: -24,
                  bottom: -24,
                  width: 68,
                  left: interpolate(ctaGlintP, [0, 1], [-100, 620]),
                  backgroundColor: 'rgba(255, 255, 255, 0.28)',
                  transform: 'rotate(22deg)',
                  pointerEvents: 'none',
                }}
              />
            )}
          </div>
        </div>

        {/* Small footer note */}
        <div
          style={{
            marginTop: 32,
            fontFamily: FONTS.mono,
            fontSize: 22,
            fontWeight: 600,
            letterSpacing: '0.06em',
            color: COLORS.textSecondary,
            opacity: footerP,
            transform: `translateY(${((1 - footerP) * 12).toFixed(1)}px)`,
          }}
        >
          {FOOTER_NOTE}
        </div>
      </div>
    </AbsoluteFill>
  );
};
