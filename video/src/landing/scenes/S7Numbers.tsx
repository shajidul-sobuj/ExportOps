import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { COLORS, FONTS } from '../../theme';
import { easeOutProgress, Odometer } from '../kit';
import { b } from '../timeline';

const STATS = [
  { target: 28, label: 'rules', startBeat: 0.0, landBeat: 1.0 },
  { target: 5, label: 'documents', startBeat: 0.8, landBeat: 2.0 },
  { target: 2, label: 'languages', startBeat: 1.6, landBeat: 3.0 },
] as const;

export const S7Numbers: React.FC = () => {
  const frame = useCurrentFrame();

  // Smooth blur dissolve entrance from S6 (f0 -> f12)
  const enterP = easeOutProgress(frame, 0, 12);
  const enterBlur = (1 - enterP) * 10;

  // Subtle continuous push-in so held beat 3->4 stays alive
  const cameraScale = interpolate(frame, [0, b(4)], [0.985, 1.028], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.canvas,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      {/* Subtle architectural frame */}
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
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 480px)',
          alignItems: 'center',
          transform: `scale(${cameraScale.toFixed(4)})`,
          opacity: enterP,
          filter: enterBlur > 0.15 ? `blur(${enterBlur.toFixed(2)}px)` : undefined,
        }}
      >
        {STATS.map((stat, idx) => {
          const itemEnter = easeOutProgress(frame, b(stat.startBeat), 12);
          const landed = frame >= b(stat.landBeat);
          const ruleP = easeOutProgress(frame, b(stat.landBeat) - 4, 12);

          return (
            <div
              key={stat.label}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '48px 24px',
                borderLeft: idx > 0 ? `2px solid ${COLORS.border}` : 'none',
                opacity: itemEnter,
                transform: `translateY(${((1 - itemEnter) * 24).toFixed(1)}px)`,
              }}
            >
              <Odometer
                from={0}
                to={stat.target}
                frame={frame}
                startFrame={b(stat.startBeat)}
                duration={b(stat.landBeat - stat.startBeat)}
                rollCycles={1}
                staggerPerDigit={3}
                fontSize={236}
                fontFamily={FONTS.display}
                fontWeight={800}
                color={COLORS.textPrimary}
              />

              {/* Crisp brand accent bar snapping in as digit lands */}
              <div
                style={{
                  marginTop: 28,
                  width: interpolate(ruleP, [0, 1], [0, 96]),
                  height: 6,
                  borderRadius: 6,
                  backgroundColor: landed ? COLORS.brand : COLORS.borderStrong,
                }}
              />

              <div
                style={{
                  marginTop: 28,
                  fontFamily: FONTS.mono,
                  fontSize: 38,
                  fontWeight: 600,
                  letterSpacing: '0.04em',
                  color: COLORS.sage,
                }}
              >
                {stat.label}
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
