import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import { BrandTile } from '../components/BrandMark';
import { DrawLine, easeOutProgress } from '../landing/kit';
import { COLORS, EASE_OUT, FONTS } from '../theme';
import { MaskRise, SelectionSweep, SlotWord, Typewriter } from './text';
import { INTRO_COPY } from './timeline';

export interface IntroProps {
  totalFrames: number;
}

// Beat 1: Typewriter (0 - 1.6s -> frames 1..49)
const TYPE_START = 3;
const TYPE_COMPRESS_START = 41;
const TYPE_COMPRESS_END = 49;

// Beat 2: Document roll-call (1.6 - 4.0s -> frames 48..128)
const ROLL_START = 48;
const ROLL_STEP = 14;
const ROLL_SLOT_DUR = 6;
const ROLL_LAST_START = ROLL_START + (INTRO_COPY.rollWords.length - 1) * ROLL_STEP; // 104
const ROLL_SUMMARY_START = ROLL_LAST_START + 2; // 106
const ROLL_COLLAPSE_START = 116;
const ROLL_COLLAPSE_DUR = 12; // 116..128

// Beat 3: Logo from a dot (4.0 - 5.6s -> frames 122..168)
const DOT_IN_START = 122;
const TILE_GROW_START = 127;
const TILE_GROW_DUR = 12; // 127..139
const RING_DRAW_START = 129;
const RING_DRAW_DUR = 18; // 129..147
const WORDMARK_SHIFT_START = 138;
const WORDMARK_SHIFT_DUR = 12; // 138..150
const WORDMARK_START = 140;
const WORDMARK_STAGGER = 2;
const WORDMARK_CHAR_DUR = 8;
const GLINT_START = 153;
const GLINT_DUR = 14; // 153..167

// Beat 4: Principle (5.6 - 8.6s -> frames 168..258)
const KICKER_SHRINK_START = 168;
const KICKER_SHRINK_DUR = 16; // 168..184
const PRINCIPLE_LEAD_START = 180;
const PRINCIPLE_SECOND_START = 193;
const PRINCIPLE_ACCENT_START = 208;
const PRINCIPLE_SWEEP_START = 224;
const PRINCIPLE_UNDERLINE_START = 240;
const PRINCIPLE_BN_START = 236;
const PRINCIPLE_BN_STAGGER = 2;

// Beat 5: Morph into Chapter 1 (8.6 - 10s -> frames 266..300)
const INTRO_MORPH_START = 266;
const INTRO_MORPH_FADE_START = 280;
const INTRO_MORPH_FADE_END = 298;

const TILE_SIZE = 120;
const RING_BOX = 180;
const RING_R = 82;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_R;

const WORDMARK_CHARS = [
  ...Array.from(INTRO_COPY.wordmarkLead).map((ch) => ({ ch, accent: false })),
  ...Array.from(INTRO_COPY.wordmarkAccent).map((ch) => ({ ch, accent: true })),
];

const BN_WORDS = INTRO_COPY.bn.trim().split(/\s+/).filter(Boolean);

export const Intro: React.FC<IntroProps> = ({ totalFrames }) => {
  const frame = useCurrentFrame();

  // Frame 0 is strictly 100% plain COLORS.canvas for a seamless loop.
  if (frame === 0) {
    return <AbsoluteFill style={{ backgroundColor: COLORS.canvas }} />;
  }

  // --- Beat 1: Typewriter ---
  const showBeat1 = frame >= 1 && frame < TYPE_COMPRESS_END;
  const compressP = interpolate(frame, [TYPE_COMPRESS_START, TYPE_COMPRESS_END], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const beat1ScaleY = 1 - compressP;
  const beat1Y = -compressP * 26;
  const beat1Blur = compressP * 12;
  const beat1Opacity = 1 - compressP;

  // --- Beat 2: Document roll-call + mono summary + collapse to dot ---
  const showBeat2 = frame >= ROLL_START && frame < ROLL_COLLAPSE_START + ROLL_COLLAPSE_DUR;
  const summaryIn = easeOutProgress(frame, ROLL_SUMMARY_START, 7);
  const summaryBlur = (1 - summaryIn) * 8;

  const collapseP = interpolate(
    frame,
    [ROLL_COLLAPSE_START, ROLL_COLLAPSE_START + ROLL_COLLAPSE_DUR],
    [0, 1],
    {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.inOut(Easing.cubic),
    },
  );
  const rollScale = 1 - collapseP;
  const rollBlur = collapseP * 10;
  const rollOpacity = interpolate(collapseP, [0, 0.55, 1], [1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Center dot bridging Beat 2 collapse into Beat 3 BrandTile growth
  const dotIn = easeOutProgress(frame, DOT_IN_START, 5);
  const dotOut = 1 - easeOutProgress(frame, TILE_GROW_START, 5);
  const dotOpacity = dotIn * dotOut;
  const dotScale = interpolate(dotIn, [0, 1], [0.2, 1]);

  // --- Beat 3 -> Beat 4: Continuous BrandTile + Wordmark lockup ---
  const showLogo = frame >= TILE_GROW_START;
  const tileGrowP = easeOutProgress(frame, TILE_GROW_START, TILE_GROW_DUR);
  const tileScale = interpolate(tileGrowP, [0, 1], [0.14, 1]);
  const tileOpacity = interpolate(tileGrowP, [0, 0.25, 1], [0, 1, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const ringDrawP = easeOutProgress(frame, RING_DRAW_START, RING_DRAW_DUR);
  const ringFadeOut = 1 - easeOutProgress(frame, KICKER_SHRINK_START, 10);
  const ringOpacity = ringFadeOut * 0.78;

  // Shift tile from dead center to left slot of horizontal lockup as wordmark blurs in
  const wordmarkShiftP = easeOutProgress(frame, WORDMARK_SHIFT_START, WORDMARK_SHIFT_DUR);
  const lockupCenterOffsetX = interpolate(wordmarkShiftP, [0, 1], [228, 0]);

  // Soft glint sweeping diagonally across BrandTile
  const glintP = interpolate(frame, [GLINT_START, GLINT_START + GLINT_DUR], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.quad),
  });
  const showGlint = frame >= GLINT_START && frame <= GLINT_START + GLINT_DUR;
  const glintX = interpolate(glintP, [0, 1], [-110, 185]);

  // Continuous shrink of Logo lockup into Kicker position at Beat 4
  const kickerP = easeOutProgress(frame, KICKER_SHRINK_START, KICKER_SHRINK_DUR);
  const lockupScale = interpolate(kickerP, [0, 1], [1, 0.36]);
  const lockupY = interpolate(kickerP, [0, 1], [0, -242]);

  // --- Beat 4: Principle lines ---
  const showPrinciple = frame >= PRINCIPLE_LEAD_START;
  const underlineP = easeOutProgress(frame, PRINCIPLE_UNDERLINE_START, 14);

  // --- Beat 5: Morph into Chapter 1 (scales down & glides into left column) ---
  const morphDuration = Math.max(1, totalFrames - INTRO_MORPH_START);
  const morphP = easeOutProgress(frame, INTRO_MORPH_START, morphDuration);
  const morphFadeOut = interpolate(frame, [INTRO_MORPH_FADE_START, INTRO_MORPH_FADE_END], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.quad),
  });

  const morphScale = interpolate(morphP, [0, 1], [1, 0.54]);
  const morphTranslateX = interpolate(morphP, [0, 1], [0, -610]);
  const morphBlur = morphFadeOut * 10;
  const morphOpacity = 1 - morphFadeOut;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.canvas,
        overflow: 'hidden',
      }}
    >
      {/* Beat 1: Centered mono typewriter */}
      {showBeat1 && (
        <AbsoluteFill
          style={{
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              opacity: beat1Opacity,
              transform: `translateY(${beat1Y.toFixed(2)}px) scaleY(${beat1ScaleY.toFixed(4)})`,
              transformOrigin: 'center top',
              filter: beat1Blur > 0.15 ? `blur(${beat1Blur.toFixed(2)}px)` : undefined,
            }}
          >
            <Typewriter
              text={INTRO_COPY.typewriterLine}
              startFrame={TYPE_START}
              charsPerFrame={2}
              blinkFrames={5}
              cursorColor={COLORS.brand}
              style={{
                fontFamily: FONTS.mono,
                fontSize: 50,
                fontWeight: 500,
                letterSpacing: '0.02em',
                color: COLORS.sage,
                lineHeight: 1.2,
              }}
            />
          </div>
        </AbsoluteFill>
      )}

      {/* Beat 2: Document roll-call slot machine + summary row -> collapse to center dot */}
      {showBeat2 && (
        <AbsoluteFill
          style={{
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: rollOpacity,
              transform: `scale(${rollScale.toFixed(4)})`,
              transformOrigin: 'center center',
              filter: rollBlur > 0.15 ? `blur(${rollBlur.toFixed(2)}px)` : undefined,
            }}
          >
            {/* Slot window holding the rolling 150px display words */}
            <div
              style={{
                position: 'relative',
                width: 1400,
                height: 196,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {INTRO_COPY.rollWords.map((item, idx) => {
                const enterFrame = ROLL_START + idx * ROLL_STEP;
                const isLast = idx === INTRO_COPY.rollWords.length - 1;
                const exitFrame = isLast ? undefined : enterFrame + ROLL_STEP;

                return (
                  <div
                    key={item.text}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <SlotWord
                      enterFrame={enterFrame}
                      enterDuration={ROLL_SLOT_DUR}
                      exitFrame={exitFrame}
                      exitDuration={ROLL_SLOT_DUR}
                      maskPaddingTop={22}
                      maskPaddingBottom={38}
                    >
                      <span
                        style={{
                          fontFamily: FONTS.display,
                          fontSize: 150,
                          fontWeight: 800,
                          letterSpacing: '-0.035em',
                          lineHeight: 1.04,
                          color: COLORS.textPrimary,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {item.text}
                      </span>
                      {item.bnTag && (
                        <span
                          style={{
                            fontFamily: FONTS.bengali,
                            fontSize: 44,
                            fontWeight: 600,
                            lineHeight: 1.35,
                            color: COLORS.brand,
                            marginLeft: 28,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {item.bnTag}
                        </span>
                      )}
                    </SlotWord>
                  </div>
                );
              })}
            </div>

            {/* Mono summary row appearing on the last word */}
            <div
              style={{
                marginTop: 28,
                height: 36,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: summaryIn,
                transform: `translateY(${((1 - summaryIn) * 14).toFixed(2)}px)`,
                filter: summaryBlur > 0.15 ? `blur(${summaryBlur.toFixed(2)}px)` : undefined,
              }}
            >
              <span
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: 22,
                  fontWeight: 600,
                  letterSpacing: '0.18em',
                  color: COLORS.sage,
                  fontVariantNumeric: 'tabular-nums',
                  whiteSpace: 'nowrap',
                }}
              >
                {INTRO_COPY.rollSummaryRow}
              </span>
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* Center seed dot bridging Beat 2 collapse into Beat 3 BrandTile */}
      {dotOpacity > 0.005 && (
        <AbsoluteFill
          style={{
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              width: 18,
              height: 18,
              borderRadius: 999,
              backgroundColor: COLORS.brand,
              opacity: dotOpacity,
              transform: `scale(${dotScale.toFixed(4)})`,
            }}
          />
        </AbsoluteFill>
      )}

      {/* Beats 3, 4 & 5: Logo -> Kicker + Principle -> Morph into Chapter 1 */}
      {showLogo && morphOpacity > 0.004 && (
        <AbsoluteFill
          style={{
            alignItems: 'center',
            justifyContent: 'center',
            opacity: morphOpacity,
            transform: `translateX(${morphTranslateX.toFixed(2)}px) scale(${morphScale.toFixed(4)})`,
            transformOrigin: 'center center',
            filter: morphBlur > 0.15 ? `blur(${morphBlur.toFixed(2)}px)` : undefined,
          }}
        >
          {/* Continuous Logo lockup (center at Beat 3 -> shrinks smoothly up into kicker at Beat 4) */}
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: 0,
              bottom: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'none',
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 40,
                transform: `translate(${lockupCenterOffsetX.toFixed(2)}px, ${lockupY.toFixed(2)}px) scale(${lockupScale.toFixed(4)})`,
                transformOrigin: 'center center',
              }}
            >
              {/* BrandTile (120px) + SVG ring + soft diagonal glint */}
              <div
                style={{
                  position: 'relative',
                  width: TILE_SIZE,
                  height: TILE_SIZE,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {/* SVG ring stroke drawing around the tile */}
                {ringOpacity > 0.005 && ringDrawP > 0.002 && (
                  <svg
                    width={RING_BOX}
                    height={RING_BOX}
                    viewBox={`0 0 ${RING_BOX} ${RING_BOX}`}
                    style={{
                      position: 'absolute',
                      left: (TILE_SIZE - RING_BOX) / 2,
                      top: (TILE_SIZE - RING_BOX) / 2,
                      overflow: 'visible',
                      opacity: ringOpacity,
                      pointerEvents: 'none',
                    }}
                  >
                    <circle
                      cx={RING_BOX / 2}
                      cy={RING_BOX / 2}
                      r={RING_R}
                      fill="none"
                      stroke={COLORS.brand}
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      strokeDasharray={RING_CIRCUMFERENCE}
                      strokeDashoffset={RING_CIRCUMFERENCE * (1 - ringDrawP)}
                      transform={`rotate(-90 ${RING_BOX / 2} ${RING_BOX / 2})`}
                    />
                  </svg>
                )}

                <div
                  style={{
                    position: 'relative',
                    width: TILE_SIZE,
                    height: TILE_SIZE,
                    borderRadius: Math.round(TILE_SIZE * 0.22),
                    overflow: 'hidden',
                    opacity: tileOpacity,
                    transform: `scale(${tileScale.toFixed(4)})`,
                  }}
                >
                  <BrandTile size={TILE_SIZE} />

                  {/* One soft diagonal glint sweeping across the tile */}
                  {showGlint && (
                    <div
                      style={{
                        position: 'absolute',
                        top: -32,
                        left: 0,
                        width: 44,
                        height: TILE_SIZE + 64,
                        background:
                          'linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.34) 48%, rgba(210, 227, 170, 0.22) 62%, transparent 100%)',
                        transform: `translateX(${glintX.toFixed(2)}px) rotate(24deg)`,
                        pointerEvents: 'none',
                      }}
                    />
                  )}
                </div>
              </div>

              {/* Wordmark: Export + Ops (brand), blur-in per letter 2 frames apart */}
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'baseline',
                  fontFamily: FONTS.display,
                  fontSize: 82,
                  fontWeight: 800,
                  letterSpacing: '-0.03em',
                  lineHeight: 1,
                }}
              >
                {WORDMARK_CHARS.map((item, idx) => {
                  const charStart = WORDMARK_START + idx * WORDMARK_STAGGER;
                  const p = interpolate(
                    frame,
                    [charStart, charStart + WORDMARK_CHAR_DUR],
                    [0, 1],
                    {
                      extrapolateLeft: 'clamp',
                      extrapolateRight: 'clamp',
                      easing: EASE_OUT,
                    },
                  );
                  const blur = (1 - p) * 12;
                  const y = (1 - p) * 10;

                  return (
                    <span
                      key={`wm-${idx}`}
                      style={{
                        display: 'inline-block',
                        color: item.accent ? COLORS.brand : COLORS.textPrimary,
                        opacity: p,
                        transform: `translateY(${y.toFixed(2)}px)`,
                        filter: blur > 0.15 ? `blur(${blur.toFixed(2)}px)` : undefined,
                      }}
                    >
                      {item.ch}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Beat 4: Principle lines + SelectionSweep + DrawLine + Bangla */}
          {showPrinciple && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                textAlign: 'center',
                padding: '0 120px',
                marginTop: 72,
              }}
            >
              {/* Line 1: "AI reads." -> "Rules judge." per-letter rise from baseline */}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'center',
                  alignItems: 'baseline',
                  columnGap: 32,
                  rowGap: 10,
                }}
              >
                <MaskRise
                  text={INTRO_COPY.principleLead}
                  startFrame={PRINCIPLE_LEAD_START}
                  stagger={1}
                  letterDuration={10}
                  style={{
                    fontFamily: FONTS.display,
                    fontSize: 108,
                    fontWeight: 800,
                    letterSpacing: '-0.035em',
                    lineHeight: 1.05,
                    color: COLORS.textPrimary,
                  }}
                />
                <MaskRise
                  text={INTRO_COPY.principleSecond}
                  startFrame={PRINCIPLE_SECOND_START}
                  stagger={1}
                  letterDuration={10}
                  style={{
                    fontFamily: FONTS.display,
                    fontSize: 108,
                    fontWeight: 800,
                    letterSpacing: '-0.035em',
                    lineHeight: 1.05,
                    color: COLORS.textPrimary,
                  }}
                />
              </div>

              {/* Line 2: "You decide." italic serif brand + SelectionSweep + DrawLine underline */}
              <div
                style={{
                  position: 'relative',
                  display: 'inline-flex',
                  alignItems: 'baseline',
                  marginTop: 18,
                  paddingBottom: 24,
                }}
              >
                <SelectionSweep
                  sweepStart={PRINCIPLE_SWEEP_START}
                  sweepDuration={9}
                  holdDuration={3}
                  retract={true}
                  retractDuration={8}
                  baseColor={COLORS.brand}
                  coveredColor={COLORS.canvas}
                  highlightColor={COLORS.brand}
                  padX={16}
                  padY={4}
                  radius={10}
                >
                  <MaskRise
                    text={INTRO_COPY.principleAccent}
                    startFrame={PRINCIPLE_ACCENT_START}
                    stagger={1}
                    letterDuration={10}
                    style={{
                      fontFamily: FONTS.serif,
                      fontStyle: 'italic',
                      fontWeight: 400,
                      fontSize: 124,
                      letterSpacing: '-0.015em',
                      lineHeight: 1.02,
                    }}
                  />
                </SelectionSweep>

                {/* Editorial DrawLine underline */}
                <svg
                  viewBox="0 0 360 18"
                  preserveAspectRatio="none"
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    bottom: 0,
                    width: '100%',
                    height: 18,
                    overflow: 'visible',
                    pointerEvents: 'none',
                  }}
                >
                  <DrawLine
                    d="M 4 12 Q 180 3 356 10"
                    progress={underlineP}
                    stroke={COLORS.brand}
                    strokeWidth={4.5}
                    strokeLinecap="round"
                  />
                </svg>
              </div>

              {/* Line 3: Bangla word-by-word blur-in (never split per letter) */}
              <div
                style={{
                  marginTop: 38,
                  display: 'inline-flex',
                  flexWrap: 'wrap',
                  justifyContent: 'center',
                  columnGap: 12,
                  rowGap: 4,
                  fontFamily: FONTS.bengali,
                  fontSize: 38,
                  fontWeight: 600,
                  lineHeight: 1.5,
                  color: COLORS.textSecondary,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {BN_WORDS.map((word, idx) => {
                  const start = PRINCIPLE_BN_START + idx * PRINCIPLE_BN_STAGGER;
                  const p = easeOutProgress(frame, start, 8);
                  const blur = (1 - p) * 10;

                  return (
                    <span
                      key={`bn-${idx}`}
                      style={{
                        display: 'inline-block',
                        opacity: p,
                        transform: `translateY(${((1 - p) * 12).toFixed(2)}px)`,
                        filter: blur > 0.15 ? `blur(${blur.toFixed(2)}px)` : undefined,
                      }}
                    >
                      {word}
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
