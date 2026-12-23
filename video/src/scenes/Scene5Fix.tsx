import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { beat } from '../beats';
import { SceneStage } from '../components/BrandMark';
import { COLORS, EASE_OUT, entrance, FONTS } from '../theme';

const RULES = Array.from({ length: 28 }, (_, i) => `R${String(i + 1).padStart(2, '0')}`);

const QTY_STEPS = [5940, 5955, 5970, 5985, 6000];

export const Scene5Fix: React.FC = () => {
  const frame = useCurrentFrame();

  // Count up on beats 1..5 (f=0, 15, 30, 45, 60)
  const stepIndex = Math.min(QTY_STEPS.length - 1, Math.max(0, Math.floor(frame / 15)));
  const currentQty = QTY_STEPS[stepIndex];
  const delta = currentQty - 6000;
  const qtyMatched = currentQty === 6000;

  // Progress bar for reconciliation steps (steps smoothly on each beat)
  const targetPct = ((currentQty - 5940) / 60) * 100;
  const beatLocal = frame % 15;
  const prevPct = stepIndex === 0 ? 0 : ((QTY_STEPS[stepIndex - 1] - 5940) / 60) * 100;
  const barPct =
    stepIndex === 0
      ? 0
      : interpolate(beatLocal, [0, 8], [prevPct, targetPct], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: EASE_OUT,
        });

  // Red chips flip green on Beats 6 (f=75) and 7 (f=90)
  const r13Fixed = frame >= beat(6);
  const r03Fixed = frame >= beat(7);

  // "All 28 rules pass" badge enters on Beat 8 (f=105)
  const passBadge = entrance(frame, beat(8), 12, 20);
  const panelAnim = entrance(frame, beat(1), 10, 16);

  const passCount = 26 + (r13Fixed ? 1 : 0) + (r03Fixed ? 1 : 0);

  return (
    <SceneStage
      eyebrow="Discrepancy Resolution"
      barTag={`RULES PASSING ${String(passCount).padStart(2, '0')} / 28`}
    >
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: 26,
          opacity: panelAnim.opacity,
          transform: panelAnim.transform,
        }}
      >
        {/* Top split: Counter reconciliation + 7x4 rule grid flipping green */}
        <div
          style={{
            flex: 1,
            display: 'grid',
            gridTemplateColumns: '1fr 1.15fr',
            gap: 28,
            alignItems: 'stretch',
          }}
        >
          {/* Left: Quantity Counter Card */}
          <div
            style={{
              backgroundColor: COLORS.surface,
              border: `1.5px solid ${qtyMatched ? COLORS.brand : COLORS.borderStrong}`,
              borderRadius: 18,
              padding: '32px 34px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: 13,
                  letterSpacing: '0.09em',
                  color: COLORS.sage,
                  textTransform: 'uppercase',
                  marginBottom: 10,
                }}
              >
                PACKING LIST · QUANTITY CORRECTION
              </div>
              <div
                style={{
                  fontFamily: FONTS.display,
                  fontSize: 34,
                  fontWeight: 700,
                  letterSpacing: '-0.02em',
                  color: COLORS.textPrimary,
                }}
              >
                Reconcile before submission
              </div>
            </div>

            {/* Big tabular counter */}
            <div
              style={{
                backgroundColor: COLORS.surfaceAlt,
                border: `1.5px solid ${qtyMatched ? COLORS.brand : COLORS.errorBorder}`,
                borderRadius: 14,
                padding: '28px 28px',
                display: 'flex',
                flexDirection: 'column',
                gap: 18,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontFamily: FONTS.mono,
                  fontSize: 16,
                  color: COLORS.textSecondary,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <span>COMMERCIAL INVOICE</span>
                <span style={{ color: COLORS.textPrimary, fontWeight: 700 }}>6,000 PCS</span>
              </div>

              <div
                style={{
                  height: 1,
                  backgroundColor: COLORS.border,
                }}
              />

              <div
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  justifyContent: 'space-between',
                }}
              >
                <span
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 16,
                    color: COLORS.textSecondary,
                  }}
                >
                  PACKING LIST
                </span>

                <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
                  <span
                    style={{
                      fontFamily: FONTS.mono,
                      fontSize: 64,
                      fontWeight: 700,
                      lineHeight: 1,
                      color: qtyMatched ? COLORS.brand : COLORS.textPrimary,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {currentQty.toLocaleString('en-US')}
                  </span>
                  <span
                    style={{
                      fontFamily: FONTS.mono,
                      fontSize: 22,
                      fontWeight: 600,
                      color: COLORS.textSecondary,
                    }}
                  >
                    PCS
                  </span>
                </div>
              </div>

              {/* Step progress bar */}
              <div
                style={{
                  width: '100%',
                  height: 10,
                  borderRadius: 99,
                  backgroundColor: COLORS.canvas,
                  border: `1px solid ${COLORS.border}`,
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${barPct.toFixed(1)}%`,
                    height: '100%',
                    backgroundColor: qtyMatched ? COLORS.brand : COLORS.warn,
                    borderRadius: 99,
                  }}
                />
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontFamily: FONTS.mono,
                  fontSize: 15,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <span style={{ color: COLORS.textSecondary }}>VARIANCE</span>
                <span
                  style={{
                    fontWeight: 700,
                    color: qtyMatched ? COLORS.brand : COLORS.error,
                  }}
                >
                  {qtyMatched ? '0 PCS · MATCHED' : `${delta} PCS`}
                </span>
              </div>
            </div>

            {/* LC amendment status line */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '14px 18px',
                borderRadius: 10,
                backgroundColor: COLORS.surfaceAlt,
                border: `1px solid ${r03Fixed ? COLORS.brand : COLORS.border}`,
                fontFamily: FONTS.mono,
                fontSize: 15,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              <span style={{ color: COLORS.textSecondary }}>R03 · LC CAP</span>
              <span
                style={{
                  fontWeight: 700,
                  color: r03Fixed ? COLORS.brand : COLORS.error,
                }}
              >
                {r03Fixed ? 'LC AMENDED · CAP USD 136,500.00' : 'USD 130,000.00 · OVER LIMIT'}
              </span>
            </div>
          </div>

          {/* Right: 7x4 Grid showing R13 & R03 flipping from red to green */}
          <div
            style={{
              backgroundColor: COLORS.surfaceAlt,
              border: `1.5px solid ${r13Fixed && r03Fixed ? COLORS.brand : COLORS.border}`,
              borderRadius: 18,
              padding: 26,
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              gridTemplateRows: 'repeat(4, 1fr)',
              gap: 12,
            }}
          >
            {RULES.map((code) => {
              const isR13 = code === 'R13';
              const isR03 = code === 'R03';
              const isRed = (isR13 && !r13Fixed) || (isR03 && !r03Fixed);
              const flipFrame = isR13 ? beat(6) : isR03 ? beat(7) : -100;
              const justFlipped = (isR13 && r13Fixed) || (isR03 && r03Fixed);

              const popScale = justFlipped
                ? interpolate(frame, [flipFrame, flipFrame + 5, flipFrame + 11], [1, 1.1, 1], {
                    extrapolateLeft: 'clamp',
                    extrapolateRight: 'clamp',
                    easing: EASE_OUT,
                  })
                : 1;

              return (
                <div
                  key={code}
                  style={{
                    backgroundColor: isRed ? COLORS.errorSurface : COLORS.surface,
                    border: `1.5px solid ${isRed ? COLORS.error : COLORS.brand}`,
                    borderRadius: 11,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    transform: `scale(${popScale.toFixed(4)})`,
                  }}
                >
                  <span
                    style={{
                      fontFamily: FONTS.mono,
                      fontSize: 20,
                      fontWeight: 700,
                      color: isRed ? COLORS.error : COLORS.textPrimary,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {code}
                  </span>
                  <span
                    style={{
                      fontFamily: FONTS.mono,
                      fontSize: 12,
                      fontWeight: 700,
                      color: isRed ? COLORS.error : COLORS.brand,
                    }}
                  >
                    {isRed ? 'FAIL' : 'PASS'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom hero badge: "All 28 rules pass" */}
        <div
          style={{
            opacity: passBadge.opacity,
            transform: passBadge.transform,
            backgroundColor: COLORS.surface,
            border: `2px solid ${COLORS.brand}`,
            borderRadius: 16,
            padding: '22px 34px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 10,
                backgroundColor: COLORS.brand,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M5 13l4 4L19 7"
                  stroke={COLORS.canvas}
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <span
              style={{
                fontFamily: FONTS.display,
                fontSize: 40,
                fontWeight: 700,
                letterSpacing: '-0.02em',
                color: COLORS.textPrimary,
              }}
            >
              All 28 rules pass
            </span>
          </div>

          <span
            style={{
              fontFamily: FONTS.mono,
              fontSize: 18,
              fontWeight: 700,
              color: COLORS.sage,
              letterSpacing: '0.06em',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            28 / 28 PASS · READY FOR BANK PACK
          </span>
        </div>
      </div>
    </SceneStage>
  );
};
