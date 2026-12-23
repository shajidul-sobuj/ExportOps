import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { beat } from '../beats';
import { SceneStage } from '../components/BrandMark';
import { COLORS, EASE_OUT, FONTS, slideInX } from '../theme';

const RULES = Array.from({ length: 28 }, (_, i) => {
  const num = i + 1;
  return `R${String(num).padStart(2, '0')}`;
});

const FAILED_RULES = new Set(['R03', 'R13']);

export const Scene4RulesJudge: React.FC = () => {
  const frame = useCurrentFrame();

  // 28 chips light up 2 per beat starting Beat 1 (f=0) through Beat 14 (f=195)
  const completedBeats = Math.min(14, Math.floor(frame / 15) + 1);
  const checkedCount = Math.min(28, completedBeats * 2);

  // Count how many failed rules have been reached so far
  const r03Flagged = frame >= beat(2); // R03 is index 2 -> pair 2 -> beat 2
  const r13Flagged = frame >= beat(7); // R13 is index 12 -> pair 7 -> beat 7
  const failCount = (r03Flagged ? 1 : 0) + (r13Flagged ? 1 : 0);

  // Two issue cards slide in on beats 14 and 15 (f=195 and f=210)
  const cardR13 = slideInX(frame, beat(14), 12, 48);
  const cardR03 = slideInX(frame, beat(15), 12, 48);

  return (
    <SceneStage
      eyebrow="Deterministic Rule Engine · R01–R28"
      barTag={`EVALUATED ${String(checkedCount).padStart(2, '0')} / 28`}
    >
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: 28,
        }}
      >
        {/* Header row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 16 }}>
            <span
              style={{
                fontFamily: FONTS.display,
                fontSize: 52,
                fontWeight: 700,
                letterSpacing: '-0.025em',
                color: COLORS.textPrimary,
              }}
            >
              Rules
            </span>
            <span
              style={{
                fontFamily: FONTS.serif,
                fontStyle: 'italic',
                fontSize: 58,
                color: COLORS.brand,
              }}
            >
              judge.
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div
              style={{
                padding: '10px 18px',
                borderRadius: 10,
                backgroundColor: COLORS.surface,
                border: `1px solid ${COLORS.borderStrong}`,
                fontFamily: FONTS.mono,
                fontSize: 18,
                fontWeight: 700,
                color: COLORS.brand,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              PASS {String(Math.max(0, checkedCount - failCount)).padStart(2, '0')}
            </div>

            <div
              style={{
                padding: '10px 18px',
                borderRadius: 10,
                backgroundColor: failCount > 0 ? COLORS.errorSurface : COLORS.surfaceAlt,
                border: `1px solid ${failCount > 0 ? COLORS.error : COLORS.border}`,
                fontFamily: FONTS.mono,
                fontSize: 18,
                fontWeight: 700,
                color: failCount > 0 ? COLORS.error : COLORS.textSecondary,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              FAIL {String(failCount).padStart(2, '0')}
            </div>
          </div>
        </div>

        {/* Two-column body: 7x4 rule chip grid (left) + issue cards (right) */}
        <div
          style={{
            flex: 1,
            display: 'grid',
            gridTemplateColumns: '1.25fr 0.95fr',
            gap: 30,
            alignItems: 'stretch',
          }}
        >
          {/* 7x4 Grid of 28 Chips */}
          <div
            style={{
              backgroundColor: COLORS.surfaceAlt,
              border: `1.5px solid ${COLORS.border}`,
              borderRadius: 18,
              padding: 28,
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              gridTemplateRows: 'repeat(4, 1fr)',
              gap: 14,
            }}
          >
            {RULES.map((code, idx) => {
              const activationBeat = Math.floor(idx / 2) + 1; // 2 chips per beat
              const startFrame = beat(activationBeat);
              const isLit = frame >= startFrame;
              const isFail = FAILED_RULES.has(code);

              const pop = interpolate(frame, [startFrame, startFrame + 9], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
                easing: EASE_OUT,
              });
              const scale = isLit ? interpolate(pop, [0, 1], [0.92, 1]) : 1;

              const bg = !isLit
                ? COLORS.canvas
                : isFail
                  ? COLORS.errorSurface
                  : COLORS.surface;
              const borderColor = !isLit
                ? COLORS.border
                : isFail
                  ? COLORS.error
                  : COLORS.brand;
              const textColor = !isLit
                ? COLORS.textSecondary
                : isFail
                  ? COLORS.error
                  : COLORS.textPrimary;

              return (
                <div
                  key={code}
                  style={{
                    backgroundColor: bg,
                    border: `1.5px solid ${borderColor}`,
                    borderRadius: 12,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    opacity: isLit ? 1 : 0.42,
                    transform: `scale(${scale.toFixed(4)})`,
                  }}
                >
                  <span
                    style={{
                      fontFamily: FONTS.mono,
                      fontSize: 22,
                      fontWeight: 700,
                      color: textColor,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {code}
                  </span>

                  {/* Status dot / glyph */}
                  <span
                    style={{
                      fontFamily: FONTS.mono,
                      fontSize: 13,
                      fontWeight: 700,
                      color: !isLit
                        ? COLORS.textSecondary
                        : isFail
                          ? COLORS.error
                          : COLORS.brand,
                    }}
                  >
                    {!isLit ? '—' : isFail ? 'FAIL' : 'PASS'}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Right: Discrepancy Issue Cards */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 20,
              justifyContent: 'center',
            }}
          >
            <div
              style={{
                fontFamily: FONTS.mono,
                fontSize: 14,
                letterSpacing: '0.08em',
                color: COLORS.textSecondary,
                textTransform: 'uppercase',
              }}
            >
              Flagged Discrepancies
            </div>

            {/* Issue Card 1: R13 */}
            <div
              style={{
                opacity: cardR13.opacity,
                transform: cardR13.transform,
                backgroundColor: COLORS.errorSurface,
                border: `1.5px solid ${COLORS.error}`,
                borderRadius: 16,
                padding: '26px 28px',
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 17,
                    fontWeight: 700,
                    color: COLORS.canvas,
                    backgroundColor: COLORS.error,
                    padding: '4px 12px',
                    borderRadius: 6,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  R13
                </span>
                <span
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 13,
                    fontWeight: 700,
                    color: COLORS.error,
                    letterSpacing: '0.08em',
                  }}
                >
                  BLOCKING DISCREPANCY
                </span>
              </div>

              <div
                style={{
                  fontFamily: FONTS.display,
                  fontSize: 27,
                  fontWeight: 700,
                  lineHeight: 1.28,
                  color: COLORS.textPrimary,
                }}
              >
                Invoice vs Packing List quantity mismatch — 6,000 vs 5,940 (−60)
              </div>

              <div
                style={{
                  display: 'flex',
                  gap: 12,
                  paddingTop: 10,
                  borderTop: `1px solid ${COLORS.errorBorder}`,
                  fontFamily: FONTS.mono,
                  fontSize: 15,
                  color: COLORS.textSecondary,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <span>CI: 6,000 PCS</span>
                <span>·</span>
                <span>PL: 5,940 PCS</span>
                <span>·</span>
                <span style={{ color: COLORS.error, fontWeight: 700 }}>−60</span>
              </div>
            </div>

            {/* Issue Card 2: R03 */}
            <div
              style={{
                opacity: cardR03.opacity,
                transform: cardR03.transform,
                backgroundColor: COLORS.errorSurface,
                border: `1.5px solid ${COLORS.error}`,
                borderRadius: 16,
                padding: '26px 28px',
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 17,
                    fontWeight: 700,
                    color: COLORS.canvas,
                    backgroundColor: COLORS.error,
                    padding: '4px 12px',
                    borderRadius: 6,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  R03
                </span>
                <span
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 13,
                    fontWeight: 700,
                    color: COLORS.error,
                    letterSpacing: '0.08em',
                  }}
                >
                  BLOCKING DISCREPANCY
                </span>
              </div>

              <div
                style={{
                  fontFamily: FONTS.display,
                  fontSize: 27,
                  fontWeight: 700,
                  lineHeight: 1.28,
                  color: COLORS.textPrimary,
                }}
              >
                LC utilisation exceeds +5% tolerance — USD 130,000.00 vs max USD 126,000.00
              </div>

              <div
                style={{
                  display: 'flex',
                  gap: 12,
                  paddingTop: 10,
                  borderTop: `1px solid ${COLORS.errorBorder}`,
                  fontFamily: FONTS.mono,
                  fontSize: 15,
                  color: COLORS.textSecondary,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <span>UTILISED: USD 130,000.00</span>
                <span>·</span>
                <span style={{ color: COLORS.error, fontWeight: 700 }}>MAX: USD 126,000.00</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </SceneStage>
  );
};
