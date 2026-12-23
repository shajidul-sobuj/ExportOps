import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { COLORS, EASE_OUT, FONTS } from '../../theme';
import {
  Chip,
  Cursor,
  easeOutProgress,
  Odometer,
  ruleCellCenter,
  S4_HANDOFF,
  S5_GRID,
} from '../kit';
import { b } from '../timeline';

const RULES = Array.from({ length: 28 }, (_, i) => {
  const num = i + 1;
  return {
    num,
    code: `R${String(num).padStart(2, '0')}`,
  };
});

// Ordered list of the 26 initially passing rules (excludes R03 and R13)
const PASSING_RULES = RULES.filter((r) => r.num !== 3 && r.num !== 13).map((r) => r.num);

const LC_AMENDED_LABEL = 'LC amended · cap USD 136,500.00';
const ALL_PASS_BADGE = 'All 28 rules pass';

export const S5Rules: React.FC = () => {
  const frame = useCurrentFrame();

  // Beat 0 -> 1.2: Continuous morph — S4 chips fly into 7x4 grid slots (no hard cut)
  const flyP = easeOutProgress(frame, 0, b(1.2));
  const gridAppear = easeOutProgress(frame, 8, b(0.9));

  // Cursor clicks "Fix" on Beat 5.5
  const dockP = easeOutProgress(frame, b(4.3), 16);
  const fixClickFrame = b(5.5);
  const fixClicked = frame >= fixClickFrame;

  // Beat 5.5 -> 6.6: 5,940 odometer-rolls to 6,000
  const qtyDone = frame >= fixClickFrame + 4 + b(1.1);

  // Beat 6.5: "LC amended · cap USD 136,500.00" chip lands
  const amendedP = easeOutProgress(frame, b(6.5), 14);

  // Beat 7.5: R03 and R13 flip from red to green!
  const redsFixedP = easeOutProgress(frame, b(7.5), 14);
  const redsAreGreen = frame >= b(7.5);

  // Beat 8.4: Badge "All 28 rules pass" lands
  const allPassP = easeOutProgress(frame, b(8.3), 14);

  // Flying chip positions (R03 and R13)
  const r03Target = ruleCellCenter(3);
  const r13Target = ruleCellCenter(13);
  const r03X = interpolate(flyP, [0, 1], [S4_HANDOFF.r03.x, r03Target.x]);
  const r03Y = interpolate(flyP, [0, 1], [S4_HANDOFF.r03.y, r03Target.y]);
  const r13X = interpolate(flyP, [0, 1], [S4_HANDOFF.r13.x, r13Target.x]);
  const r13Y = interpolate(flyP, [0, 1], [S4_HANDOFF.r13.y, r13Target.y]);
  const flyBlur = flyP > 0.05 && flyP < 0.88 ? Math.sin(flyP * Math.PI) * 3.2 : 0;

  // Cursor glides in to click "Fix" button
  const cursorOpacity = interpolate(frame, [b(4.4), b(4.7), b(6.1), b(6.6)], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Compute how many passing rules have flipped so far
  // 13 pairs across Beats 1.2 -> 4.35 (~7.3 frames per pair, crisp rhythmic cascade)
  const passStartFrame = b(1.2);
  const pairInterval = 7.3;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.canvas,
        overflow: 'hidden',
      }}
    >
      {/* Architectural frame */}
      <div
        style={{
          position: 'absolute',
          inset: 36,
          border: `2px solid ${COLORS.border}`,
          borderRadius: 28,
          pointerEvents: 'none',
        }}
      />

      {/* Top header */}
      <div
        style={{
          position: 'absolute',
          top: 66,
          left: S5_GRID.left,
          width: S5_GRID.cols * S5_GRID.cellW + (S5_GRID.cols - 1) * S5_GRID.gapX,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          opacity: gridAppear,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 24 }}>
          <span
            style={{
              fontFamily: FONTS.display,
              fontSize: 72,
              fontWeight: 800,
              color: COLORS.textPrimary,
              letterSpacing: '-0.03em',
              lineHeight: 1,
            }}
          >
            Rule Engine
          </span>
          <span
            style={{
              fontFamily: FONTS.mono,
              fontSize: 26,
              fontWeight: 600,
              color: COLORS.textSecondary,
              letterSpacing: '0.06em',
            }}
          >
            R01 — R28
          </span>
        </div>

        {/* Badge: "All 28 rules pass" when resolved, otherwise live error status */}
        {allPassP > 0.01 ? (
          <div
            style={{
              transform: `scale(${interpolate(allPassP, [0, 1], [0.84, 1], { easing: EASE_OUT }).toFixed(3)})`,
              opacity: allPassP,
            }}
          >
            <Chip
              label={ALL_PASS_BADGE}
              tone="brand"
              size="lg"
              icon={
                <svg width={26} height={26} viewBox="0 0 20 20" fill="none">
                  <path
                    d="M4.5 10.5L8.2 14.2L15.8 6.5"
                    stroke={COLORS.brand}
                    strokeWidth={2.6}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              }
            />
          </div>
        ) : (
          <Chip
            label={redsAreGreen ? '28 / 28 PASS' : '26 PASS · 2 FAILED'}
            tone={redsAreGreen ? 'brand' : 'error'}
            size="md"
            showDot
          />
        )}
      </div>

      {/* 7 x 4 Rule Grid (~1.8x larger chips) */}
      <div
        style={{
          position: 'absolute',
          left: S5_GRID.left,
          top: S5_GRID.top,
          width: S5_GRID.cols * S5_GRID.cellW + (S5_GRID.cols - 1) * S5_GRID.gapX,
          display: 'grid',
          gridTemplateColumns: `repeat(${S5_GRID.cols}, ${S5_GRID.cellW}px)`,
          columnGap: S5_GRID.gapX,
          rowGap: S5_GRID.gapY,
        }}
      >
        {RULES.map((rule) => {
          const isErrorRule = rule.num === 3 || rule.num === 13;
          const passOrder = PASSING_RULES.indexOf(rule.num);
          const pairIndex = passOrder >= 0 ? Math.floor(passOrder / 2) : -1;
          const flipFrame = pairIndex >= 0 ? passStartFrame + pairIndex * pairInterval : Infinity;

          const hasPassed = isErrorRule ? redsAreGreen : frame >= flipFrame;
          const flipLocal = isErrorRule
            ? redsFixedP
            : easeOutProgress(frame, flipFrame, 10);

          // For R03 and R13, wait until flying chips land (flyP >= 0.92) before showing solid cell
          const cellVisible = isErrorRule
            ? interpolate(flyP, [0.85, 1], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              })
            : gridAppear;

          const bg = hasPassed
            ? '#102B21'
            : isErrorRule
              ? COLORS.errorSurface
              : COLORS.surfaceAlt;

          const border = hasPassed
            ? COLORS.brand
            : isErrorRule
              ? COLORS.error
              : COLORS.border;

          const textColor = hasPassed
            ? COLORS.brand
            : isErrorRule
              ? COLORS.error
              : COLORS.textSecondary;

          const statusText = hasPassed
            ? 'PASS'
            : isErrorRule
              ? rule.num === 3
                ? 'LC CAP'
                : 'QTY −60'
              : 'WAIT';

          return (
            <div
              key={rule.code}
              style={{
                height: S5_GRID.cellH,
                borderRadius: 18,
                backgroundColor: bg,
                border: `2.5px solid ${border}`,
                padding: '18px 22px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                opacity: cellVisible,
                transform: `scale(${
                  hasPassed
                    ? interpolate(flipLocal, [0, 0.5, 1], [0.95, 1.03, 1]).toFixed(3)
                    : '1'
                })`,
                boxSizing: 'border-box',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 38,
                    fontWeight: 700,
                    lineHeight: 1,
                    color: hasPassed
                      ? COLORS.textPrimary
                      : isErrorRule
                        ? COLORS.error
                        : COLORS.textSecondary,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {rule.code}
                </span>

                {hasPassed ? (
                  <svg width={34} height={34} viewBox="0 0 20 20" fill="none">
                    <circle cx={10} cy={10} r={9} fill="#165144" />
                    <path
                      d="M6.2 10.2L8.8 12.8L14 7.5"
                      stroke={COLORS.brand}
                      strokeWidth={2.4}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : isErrorRule ? (
                  <span
                    style={{
                      width: 16,
                      height: 16,
                      borderRadius: 99,
                      backgroundColor: COLORS.error,
                    }}
                  />
                ) : (
                  <span
                    style={{
                      width: 12,
                      height: 12,
                      borderRadius: 99,
                      backgroundColor: COLORS.borderStrong,
                    }}
                  />
                )}
              </div>

              <div
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: 22,
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  lineHeight: 1,
                  color: textColor,
                }}
              >
                {statusText}
              </div>
            </div>
          );
        })}
      </div>

      {/* Flying chips from S4 -> S5 grid cells (continuous morph, no cut) */}
      {flyP < 0.96 && (
        <>
          <div
            style={{
              position: 'absolute',
              left: r13X,
              top: r13Y,
              transform: 'translate(-50%, -50%)',
              opacity: interpolate(flyP, [0.85, 0.96], [1, 0], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              }),
              filter: flyBlur > 0.2 ? `blur(${flyBlur.toFixed(2)}px)` : undefined,
              zIndex: 25,
            }}
          >
            <Chip label="R13 · −60 PCS" tone="error" size="md" showDot />
          </div>
          <div
            style={{
              position: 'absolute',
              left: r03X,
              top: r03Y,
              transform: 'translate(-50%, -50%)',
              opacity: interpolate(flyP, [0.85, 0.96], [1, 0], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              }),
              filter: flyBlur > 0.2 ? `blur(${flyBlur.toFixed(2)}px)` : undefined,
              zIndex: 25,
            }}
          >
            <Chip label="R03" tone="error" size="md" showDot />
          </div>
        </>
      )}

      {/* Large resolution action dock below the grid */}
      {dockP > 0.01 && (
        <div
          style={{
            position: 'absolute',
            left: S5_GRID.left,
            width: S5_GRID.cols * S5_GRID.cellW + (S5_GRID.cols - 1) * S5_GRID.gapX,
            top: 804,
            padding: '28px 36px',
            borderRadius: 24,
            backgroundColor: COLORS.surface,
            border: `2.5px solid ${redsAreGreen ? COLORS.brand : COLORS.borderStrong}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 28,
            opacity: dockP,
            transform: `translateY(${((1 - dockP) * 28).toFixed(1)}px)`,
            boxShadow: '0 26px 64px rgba(0,0,0,0.45)',
            boxSizing: 'border-box',
          }}
        >
          {/* Left: Packing List Qty odometer roll 5,940 -> 6,000 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexShrink: 0 }}>
            <div
              style={{
                fontFamily: FONTS.mono,
                fontSize: 22,
                fontWeight: 700,
                color: COLORS.textSecondary,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                whiteSpace: 'nowrap',
              }}
            >
              R13 · PL QTY
            </div>
            <div
              style={{
                padding: '14px 24px',
                borderRadius: 16,
                backgroundColor: qtyDone ? '#112E24' : COLORS.errorSurface,
                border: `2px solid ${qtyDone ? COLORS.brand : COLORS.error}`,
                display: 'inline-flex',
                alignItems: 'baseline',
                gap: 10,
              }}
            >
              <Odometer
                from={5940}
                to={6000}
                frame={frame}
                startFrame={fixClickFrame + 4}
                duration={b(1.15)}
                rollCycles={1}
                staggerPerDigit={2}
                fontSize={44}
                fontFamily={FONTS.mono}
                fontWeight={700}
                color={qtyDone ? COLORS.brand : COLORS.error}
              />
              <span
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: 28,
                  fontWeight: 700,
                  color: qtyDone ? COLORS.brand : COLORS.error,
                }}
              >
                PCS
              </span>
            </div>
          </div>

          {/* Center: LC amended chip landing on beat 6.5 */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1 }}>
            {amendedP > 0.01 ? (
              <div
                style={{
                  opacity: amendedP,
                  transform: `scale(${interpolate(amendedP, [0, 1], [0.85, 1], { easing: EASE_OUT }).toFixed(3)}) translateY(${((1 - amendedP) * 10).toFixed(1)}px)`,
                }}
              >
                <Chip
                  label={LC_AMENDED_LABEL}
                  tone="brand"
                  size="md"
                  showDot
                  style={{ fontSize: 26, padding: '16px 28px' }}
                />
              </div>
            ) : (
              <Chip
                label="R03 · LC cap USD 126,000.00"
                tone="error"
                size="md"
                showDot
                style={{ fontSize: 26, padding: '16px 28px' }}
              />
            )}
          </div>

          {/* Right: Fix button */}
          <div
            style={{
              padding: '22px 48px',
              borderRadius: 18,
              backgroundColor: redsAreGreen ? '#112E24' : COLORS.brand,
              border: `2.5px solid ${COLORS.brand}`,
              color: redsAreGreen ? COLORS.brand : COLORS.canvas,
              fontFamily: FONTS.display,
              fontSize: 32,
              fontWeight: 800,
              letterSpacing: '-0.01em',
              transform:
                frame >= fixClickFrame && frame < fixClickFrame + 8
                  ? 'scale(0.92)'
                  : 'scale(1)',
              flexShrink: 0,
            }}
          >
            {redsAreGreen ? 'Fixed ✓' : fixClicked ? 'Applying…' : 'Fix'}
          </div>
        </div>
      )}

      {/* Cursor clicks "Fix" */}
      <Cursor
        frame={frame}
        opacity={cursorOpacity}
        keyframes={[
          { frame: b(4.4), x: 1660, y: 1020 },
          { frame: fixClickFrame, x: 1680, y: 879, click: true },
          { frame: b(6.5), x: 1740, y: 950 },
        ]}
      />
    </AbsoluteFill>
  );
};
