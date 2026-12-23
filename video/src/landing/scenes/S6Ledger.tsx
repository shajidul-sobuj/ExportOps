import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { COLORS, EASE_OUT, FONTS } from '../../theme';
import { Bar, Chip, Cursor, easeOutProgress, S5_GRID } from '../kit';
import { b } from '../timeline';

const PACK_HEADER = 'BANK SUBMISSION PACK';
const PACK_SUBTITLE = 'LC #BD-LC-2026-019 · SHP-2026-0412';
const PACK_ROWS = [
  { id: 'ci', label: 'Commercial Invoice', detail: 'USD 52,000.00', beat: 7.2 },
  { id: 'pl', label: 'Packing List', detail: '6,000 PCS · Matched', beat: 7.6 },
  { id: 'lc', label: 'Letter of Credit', detail: 'Cap USD 136,500.00', beat: 8.0 },
  { id: 'bl', label: 'Bill of Lading', detail: 'Chattogram → Hamburg', beat: 8.4 },
  { id: 'ud', label: 'Utilization Declaration', detail: '19,200 / 30,000 PCS', beat: 8.8 },
] as const;

export const S6Ledger: React.FC = () => {
  const frame = useCurrentFrame();

  // Beat 0 -> 1.1: Continuous morph from S5 7x4 green grid shrinking up into compact top badge strip
  const shrinkP = easeOutProgress(frame, 0, b(1.1));

  // Balance panel unfolds as grid shrinks up
  const ledgerP = easeOutProgress(frame, b(0.75), b(0.8));

  // Three balance bars fill on beats: LC (Beat 1.5), UD (Beat 2.5), Bond (Beat 3.5)
  const lcFill = easeOutProgress(frame, b(1.5), b(1.0)) * 0.95;
  const udFill = easeOutProgress(frame, b(2.5), b(1.0)) * 0.64;
  const bondFill = easeOutProgress(frame, b(3.5), b(1.0)) * 0.42;

  // "Generate bank pack" button appears in top-right of centered ledger at Beat 4.2, cursor clicks at Beat 5.5
  const btnEnter = easeOutProgress(frame, b(4.2), 14);
  const clickFrame = b(5.5);
  const morphP = easeOutProgress(frame, clickFrame + 4, b(1.3));

  // Ledger column starts centred & large (1320px = 68.75% width), then slides left as Pack enters on right
  const ledgerLeft = interpolate(morphP, [0, 1], [300, 76]);
  const ledgerW = interpolate(morphP, [0, 1], [1320, 964]);
  const titleFontSize = 72;

  // Morph geometry: button (440x84 inside centered header) -> A4 Bank Submission Pack card (760x904 on right, matching ledger height)
  const cardW = interpolate(morphP, [0, 1], [440, 760]);
  const cardH = interpolate(morphP, [0, 1], [84, 904]);
  const cardTop = interpolate(morphP, [0, 1], [142, 88]);
  const cardLeft = interpolate(morphP, [0, 1], [1180, 1084]);

  const btnLabelOpacity = interpolate(morphP, [0, 0.28], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const packContentOpacity = interpolate(morphP, [0.52, 1], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Cursor path to click "Generate bank pack"
  const cursorOpacity = interpolate(frame, [b(4.5), b(4.8), b(6.0), b(6.5)], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const lcPct = Math.round((lcFill / 0.95) * 95);
  const udPct = Math.round((udFill / 0.64) * 64);
  const bondPct = Math.round((bondFill / 0.42) * 42);

  // Morphing S5 7x4 grid geometry shrinking up to centered ledger header pill
  const gridFullW = S5_GRID.cols * S5_GRID.cellW + (S5_GRID.cols - 1) * S5_GRID.gapX;
  const gridScaleX = interpolate(shrinkP, [0, 1], [1, 0.28]);
  const gridScaleY = interpolate(shrinkP, [0, 1], [1, 0.08]);
  const gridTranslateX = interpolate(shrinkP, [0, 1], [0, 185]);
  const gridTranslateY = interpolate(shrinkP, [0, 1], [0, -80]);
  const gridFade = interpolate(shrinkP, [0.55, 1], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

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

      {/* Continuous morphing mini-echo of S5 7x4 green grid shrinking upward */}
      {gridFade > 0.01 && (
        <div
          style={{
            position: 'absolute',
            left: S5_GRID.left,
            top: S5_GRID.top,
            width: gridFullW,
            display: 'grid',
            gridTemplateColumns: `repeat(${S5_GRID.cols}, ${S5_GRID.cellW}px)`,
            columnGap: S5_GRID.gapX,
            rowGap: S5_GRID.gapY,
            transformOrigin: 'top left',
            transform: `translate(${gridTranslateX.toFixed(1)}px, ${gridTranslateY.toFixed(1)}px) scale(${gridScaleX.toFixed(3)}, ${gridScaleY.toFixed(3)})`,
            opacity: gridFade,
            pointerEvents: 'none',
          }}
        >
          {Array.from({ length: 28 }, (_, i) => (
            <div
              key={i}
              style={{
                height: S5_GRID.cellH,
                borderRadius: 18,
                backgroundColor: '#102B21',
                border: `2.5px solid ${COLORS.brand}`,
              }}
            />
          ))}
        </div>
      )}

      {/* Ledger Column: Centred & large first, then slides left as Bank Submission Pack enters */}
      <div
        style={{
          position: 'absolute',
          left: ledgerLeft,
          top: 88,
          width: ledgerW,
          height: 904,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          opacity: ledgerP,
          transform: `translateY(${((1 - ledgerP) * 24).toFixed(1)}px)`,
        }}
      >
        {/* Header landed from shrunk grid */}
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <div>
            <Chip label="ALL 28 RULES PASS · LEDGER UPDATED" tone="brand" size="sm" showDot />
            <div
              style={{
                marginTop: 18,
                fontFamily: FONTS.display,
                fontSize: titleFontSize,
                fontWeight: 800,
                color: COLORS.textPrimary,
                letterSpacing: '-0.03em',
                lineHeight: 1.04,
                whiteSpace: 'nowrap',
              }}
            >
              Live Facility Balances
            </div>
          </div>
        </div>

        {/* Three evenly proportioned balance bar cards matching right A4 card height */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
          {/* Balance Card 1: LC */}
          <div
            style={{
              padding: '38px 38px',
              borderRadius: 22,
              backgroundColor: COLORS.surface,
              border: `2px solid ${COLORS.borderStrong}`,
            }}
          >
            <Bar
              label="LC"
              valueText="USD 130,000.00 / 136,500.00"
              percentText={`${lcPct}%`}
              fillRatio={lcFill}
              tone={lcPct >= 90 ? 'warn' : 'brand'}
              height={32}
              labelSize={34}
              valueSize={30}
              percentSize={34}
            />
          </div>

          {/* Balance Card 2: UD */}
          <div
            style={{
              padding: '38px 38px',
              borderRadius: 22,
              backgroundColor: COLORS.surface,
              border: `2px solid ${COLORS.borderStrong}`,
            }}
          >
            <Bar
              label="UD"
              valueText="19,200 / 30,000 PCS"
              percentText={`${udPct}%`}
              fillRatio={udFill}
              tone="brand"
              height={32}
              labelSize={34}
              valueSize={30}
              percentSize={34}
            />
          </div>

          {/* Balance Card 3: Bond */}
          <div
            style={{
              padding: '38px 38px',
              borderRadius: 22,
              backgroundColor: COLORS.surface,
              border: `2px solid ${COLORS.borderStrong}`,
            }}
          >
            <Bar
              label="Bond"
              valueText="42.0 / 100.0 MT"
              percentText={`${bondPct}%`}
              fillRatio={bondFill}
              tone="brand"
              height={32}
              labelSize={34}
              valueSize={30}
              percentSize={34}
            />
          </div>
        </div>

        {/* Clean aligned footer bar matching right A4 card baseline */}
        <div
          style={{
            padding: '20px 28px',
            borderRadius: 16,
            backgroundColor: COLORS.surfaceAlt,
            border: `2px solid ${COLORS.border}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span
            style={{
              fontFamily: FONTS.mono,
              fontSize: 20,
              fontWeight: 600,
              color: COLORS.textSecondary,
              letterSpacing: '0.05em',
            }}
          >
            SHP-2026-0412 · ALL LIMITS WITHIN CAP
          </span>
          <span
            style={{
              fontFamily: FONTS.mono,
              fontSize: 20,
              fontWeight: 700,
              color: COLORS.brand,
              letterSpacing: '0.06em',
            }}
          >
            SYNCED
          </span>
        </div>
      </div>

      {/* "Generate bank pack" button morphing continuously into A4 Bank Submission Pack on right at matching height */}
      {btnEnter > 0.01 && (
        <div
          style={{
            position: 'absolute',
            left: cardLeft,
            top: cardTop,
            width: cardW,
            height: cardH,
            borderRadius: 24,
            backgroundColor: morphP > 0.35 ? COLORS.surface : COLORS.brand,
            border: `2.5px solid ${morphP > 0.35 ? COLORS.borderStrong : COLORS.brand}`,
            boxShadow: '0 28px 72px rgba(0, 0, 0, 0.48)',
            overflow: 'hidden',
            opacity: btnEnter,
            transform: `scale(${
              frame >= clickFrame && frame < clickFrame + 7
                ? '0.95'
                : interpolate(btnEnter, [0, 1], [0.9, 1]).toFixed(3)
            })`,
            boxSizing: 'border-box',
          }}
        >
          {/* Button state */}
          {btnLabelOpacity > 0.01 && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 16,
                opacity: btnLabelOpacity,
                color: COLORS.canvas,
                fontFamily: FONTS.display,
                fontSize: 28,
                fontWeight: 800,
                letterSpacing: '-0.02em',
                whiteSpace: 'nowrap',
              }}
            >
              <span>Generate bank pack</span>
              <svg width={26} height={26} viewBox="0 0 24 24" fill="none">
                <path
                  d="M5 12H19M19 12L13 6M19 12L13 18"
                  stroke={COLORS.canvas}
                  strokeWidth={2.6}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          )}

          {/* A4 Bank Submission Pack Card assembling inside */}
          {packContentOpacity > 0.01 && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                padding: '32px 34px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                opacity: packContentOpacity,
                boxSizing: 'border-box',
              }}
            >
              {/* A4 Header */}
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingBottom: 22,
                    borderBottom: `2px solid ${COLORS.border}`,
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontFamily: FONTS.mono,
                        fontSize: 18,
                        fontWeight: 700,
                        letterSpacing: '0.1em',
                        color: COLORS.brand,
                      }}
                    >
                      {PACK_HEADER}
                    </div>
                    <div
                      style={{
                        marginTop: 6,
                        fontFamily: FONTS.display,
                        fontSize: 34,
                        fontWeight: 800,
                        color: COLORS.textPrimary,
                        letterSpacing: '-0.02em',
                        lineHeight: 1.1,
                      }}
                    >
                      Export Submission Set
                    </div>
                    <div
                      style={{
                        marginTop: 6,
                        fontFamily: FONTS.mono,
                        fontSize: 18,
                        color: COLORS.textSecondary,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {PACK_SUBTITLE}
                    </div>
                  </div>

                  <div
                    style={{
                      padding: '10px 18px',
                      borderRadius: 12,
                      backgroundColor: '#112E24',
                      border: `2px solid ${COLORS.brand}`,
                      fontFamily: FONTS.mono,
                      fontSize: 18,
                      fontWeight: 700,
                      color: COLORS.brand,
                      flexShrink: 0,
                    }}
                  >
                    A4 PDF
                  </div>
                </div>

                {/* Checklist rows ticking one by one */}
                <div
                  style={{
                    marginTop: 24,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 14,
                  }}
                >
                  {PACK_ROWS.map((row) => {
                    const rowP = easeOutProgress(frame, b(row.beat) - 6, 12);
                    const tickP = easeOutProgress(frame, b(row.beat), 10);

                    return (
                      <div
                        key={row.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '20px 22px',
                          borderRadius: 16,
                          backgroundColor: COLORS.surfaceAlt,
                          border: `2px solid ${tickP > 0.5 ? COLORS.borderStrong : COLORS.border}`,
                          opacity: rowP,
                          transform: `translateY(${((1 - rowP) * 10).toFixed(1)}px)`,
                          gap: 14,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 16, minWidth: 0 }}>
                          <div
                            style={{
                              width: 34,
                              height: 34,
                              borderRadius: 10,
                              backgroundColor: tickP > 0.3 ? '#112E24' : COLORS.surface,
                              border: `2px solid ${tickP > 0.3 ? COLORS.brand : COLORS.border}`,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                              transform: `scale(${interpolate(tickP, [0, 0.6, 1], [0.8, 1.08, 1], { easing: EASE_OUT }).toFixed(3)})`,
                            }}
                          >
                            {tickP > 0.2 && (
                              <svg width={20} height={20} viewBox="0 0 16 16" fill="none">
                                <path
                                  d="M3.2 8.2L6.4 11.4L13 4.8"
                                  stroke={COLORS.brand}
                                  strokeWidth={2.4}
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </svg>
                            )}
                          </div>
                          <span
                            style={{
                              fontFamily: FONTS.sans,
                              fontSize: 22,
                              fontWeight: 700,
                              color: COLORS.textPrimary,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {row.label}
                          </span>
                        </div>

                        <span
                          style={{
                            fontFamily: FONTS.mono,
                            fontSize: 20,
                            fontWeight: 600,
                            color: COLORS.textSecondary,
                            fontVariantNumeric: 'tabular-nums',
                            whiteSpace: 'nowrap',
                            flexShrink: 0,
                          }}
                        >
                          {row.detail}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* A4 Footer verification stamp */}
              <div
                style={{
                  paddingTop: 22,
                  borderTop: `2px solid ${COLORS.border}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 18,
                    fontWeight: 700,
                    color: COLORS.sage,
                    letterSpacing: '0.06em',
                  }}
                >
                  READY FOR BANK SUBMISSION
                </span>
                <Chip label="VERIFIED" tone="brand" size="sm" showDot />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Cursor clicks Generate bank pack */}
      <Cursor
        frame={frame}
        opacity={cursorOpacity}
        keyframes={[
          { frame: b(4.5), x: 1580, y: 460 },
          { frame: clickFrame, x: 1400, y: 184, click: true },
          { frame: b(6.4), x: 1620, y: 310 },
        ]}
      />
    </AbsoluteFill>
  );
};
