import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { COLORS, EASE_OUT, FONTS } from '../../theme';
import { DrawLine, easeOutProgress } from '../kit';
import { b } from '../timeline';

const WORD_FIVE = 'Five';
const DOC_CHIPS = [
  { code: 'CI', beat: 1.0 },
  { code: 'PL', beat: 1.5 },
  { code: 'LC', beat: 2.0 },
  { code: 'B/L', beat: 2.5 },
  { code: 'UD', beat: 3.0 },
] as const;
const WORD_DOCS = 'documents.';
const PHRASE_ANSWER = 'One answer.';

export const S2Kinetic: React.FC = () => {
  const frame = useCurrentFrame();

  // Hard cut phases on beats:
  // 0.0 -> 3.5: "Five" + [CI][PL][LC][B/L][UD] popping inline one per half-beat
  // 3.5 -> 4.5: "documents." (Instrument Serif italic, brand)
  // 4.5 -> 6.0: Full-frame brand green with "One answer." in canvas colour
  const isDocsPhase = frame >= b(3.5) && frame < b(4.5);
  const isAnswerPhase = frame >= b(4.5);

  // Phase 3: Full-frame brand green inversion
  if (isAnswerPhase) {
    const local = frame - b(4.5);
    const punch = easeOutProgress(local, 0, 8);
    const pushScale = interpolate(local, [0, b(1.5)], [0.97, 1.03], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });

    return (
      <AbsoluteFill
        style={{
          backgroundColor: COLORS.brand,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: 210,
            fontWeight: 800,
            letterSpacing: '-0.04em',
            color: COLORS.canvas,
            transform: `scale(${(pushScale * interpolate(punch, [0, 1], [0.94, 1])).toFixed(4)})`,
            opacity: punch,
            lineHeight: 1,
          }}
        >
          {PHRASE_ANSWER}
        </div>
      </AbsoluteFill>
    );
  }

  // Phase 2: "documents." in Instrument Serif italic, brand green
  if (isDocsPhase) {
    const local = frame - b(3.5);
    const enter = easeOutProgress(local, 0, 9);
    const lineP = easeOutProgress(local, 4, 18);
    const drift = interpolate(local, [0, b(1)], [1.0, 1.028], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });

    return (
      <AbsoluteFill
        style={{
          backgroundColor: COLORS.canvas,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            transform: `scale(${drift.toFixed(4)})`,
          }}
        >
          <div
            style={{
              fontFamily: FONTS.serif,
              fontStyle: 'italic',
              fontWeight: 400,
              fontSize: 256,
              letterSpacing: '-0.02em',
              color: COLORS.brand,
              lineHeight: 1.02,
              opacity: enter,
              transform: `translateY(${((1 - enter) * 18).toFixed(1)}px)`,
            }}
          >
            {WORD_DOCS}
          </div>

          <svg width={1040} height={22} viewBox="0 0 1040 22" style={{ marginTop: 18 }}>
            <DrawLine
              d="M 10 11 L 1030 11"
              progress={lineP}
              stroke={COLORS.borderStrong}
              strokeWidth={4}
            />
          </svg>
        </div>
      </AbsoluteFill>
    );
  }

  // Phase 1: "Five" -> five doc chips pop inline after it one per half-beat
  const fiveEnter = easeOutProgress(frame, 0, 8);
  const chipCountVisible = DOC_CHIPS.filter((c) => frame >= b(c.beat)).length;
  // Smooth shift as chips join inline so composition stays balanced
  const rowShift = interpolate(
    frame,
    [b(0.95), b(1.15), b(3.0), b(3.3)],
    [0, -40, -140, -140],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE_OUT },
  );

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.canvas,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 34,
          transform: `translateX(${(chipCountVisible > 0 ? 0 : 0).toFixed(1)}px)`,
        }}
      >
        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: 176,
            fontWeight: 800,
            letterSpacing: '-0.04em',
            color: COLORS.textPrimary,
            lineHeight: 1,
            opacity: fiveEnter,
            transform: `translateY(${((1 - fiveEnter) * 16).toFixed(1)}px)`,
            flexShrink: 0,
          }}
        >
          {WORD_FIVE}
        </div>

        {/* Inline doc chips popping one per half-beat */}
        {frame >= b(1.0) && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 20,
              marginLeft: Math.max(0, -rowShift * 0.04),
            }}
          >
            {DOC_CHIPS.map((chip) => {
              const start = b(chip.beat);
              if (frame < start) return null;
              const pop = easeOutProgress(frame, start, 10);
              const isLatest = frame >= start && frame < start + b(0.5);

              return (
                <div
                  key={chip.code}
                  style={{
                    height: 118,
                    minWidth: 156,
                    padding: '0 34px',
                    borderRadius: 24,
                    backgroundColor: isLatest ? '#133528' : COLORS.surface,
                    border: `2.5px solid ${isLatest ? COLORS.brand : COLORS.borderStrong}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: FONTS.mono,
                    fontSize: 44,
                    fontWeight: 700,
                    letterSpacing: '0.02em',
                    color: isLatest ? COLORS.brand : COLORS.textPrimary,
                    opacity: pop,
                    transform: `scale(${interpolate(pop, [0, 1], [0.76, 1]).toFixed(3)}) translateY(${((1 - pop) * 14).toFixed(1)}px)`,
                  }}
                >
                  {chip.code}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
