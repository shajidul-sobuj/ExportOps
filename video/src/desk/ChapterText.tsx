import React from 'react';
import { Easing, interpolate, useCurrentFrame } from 'remotion';
import { easeOutProgress } from '../landing/kit';
import { COLORS, FONTS } from '../theme';
import { STAGE_HEIGHT, STAGE_LEFT, STAGE_TOP } from './Stage';
import { MaskRise, SelectionSweep, Typewriter } from './text';
import { FEATURE_CHAPTER_COUNT, TitleSpan, TRANSITION_FRAMES } from './timeline';

// Left editorial column with generous outer margin and a clean 42 px breathing gutter before the stage.
export const LEFT_COL_LEFT = 84;
export const LEFT_COL_GUTTER = 42;
export const LEFT_COL_WIDTH = STAGE_LEFT - LEFT_COL_LEFT - LEFT_COL_GUTTER; // 504

interface WordToken {
  text: string;
  accent: boolean;
}

export function tokenizeTitle(spans: readonly TitleSpan[]): WordToken[] {
  const words: WordToken[] = [];
  for (const span of spans) {
    const parts = span.t.trim().split(/\s+/).filter(Boolean);
    for (const part of parts) {
      words.push({ text: part, accent: Boolean(span.accent) });
    }
  }
  return words;
}

export interface ChapterTextProps {
  kicker: string;
  title: readonly TitleSpan[];
  bn: string;
  totalFrames: number;
  /** Local frame when the kicker begins typing (default 6 so old text clears first). */
  enterDelay?: number;
  /** Set true on chapter 1 when morphing in from the intro card. */
  fromIntro?: boolean;
}

const LETTER_STAGGER = 1;
const LETTER_DURATION = 9;
const ACCENT_DELAY_FRAMES = 6;
const ACCENT_SWEEP_DUR = 6;
const ACCENT_SWEEP_HOLD = 2;
const ACCENT_SWEEP_RETRACT = 6;
const ACCENT_SWEEP_WORD_STEP = 3;
const BN_WORD_STAGGER = 3;
const BN_WORD_DUR = 9;
const CARET_BLINK_HALF_PERIOD = 15;
const EXIT_SWEEP_TOTAL = 7;
const EXIT_BLUR_START = 7;
const EXIT_BLUR_FRAMES = 7;

export const ChapterText: React.FC<ChapterTextProps> = ({
  kicker,
  title,
  bn,
  totalFrames,
  enterDelay = 6,
  fromIntro = false,
}) => {
  const frame = useCurrentFrame();
  const words = tokenizeTitle(title);
  const bnWords = bn.trim().split(/\s+/).filter(Boolean);

  // Enter choreography:
  // 1) Kicker types on with block cursor (blinks twice, then hides)
  // 2) Plain title letters rise from baseline (1-frame stagger)
  // 3) Accent words follow 6 frames later with per-letter rise + brief selection sweep
  // 4) Bangla words blur in word by word (never split per letter)
  const kickerStart = enterDelay;
  const titleStart = enterDelay + 5;

  let plainCharCursor = 0;
  const plainStarts: number[] = [];
  for (const w of words) {
    if (!w.accent) {
      plainStarts.push(titleStart + plainCharCursor * LETTER_STAGGER);
      plainCharCursor += Array.from(w.text).length + 1;
    } else {
      plainStarts.push(0);
    }
  }

  const lastPlainCharFrame =
    plainCharCursor > 0 ? titleStart + Math.max(0, plainCharCursor - 2) * LETTER_STAGGER : titleStart;
  const accentStart = lastPlainCharFrame + ACCENT_DELAY_FRAMES;

  let accentCharCursor = 0;
  let accentWordIdx = 0;
  const wordMeta = words.map((w, idx) => {
    if (!w.accent) {
      return {
        ...w,
        riseStart: plainStarts[idx],
        accentIdx: -1,
      };
    }
    const riseStart = accentStart + accentCharCursor * LETTER_STAGGER;
    accentCharCursor += Array.from(w.text).length + 1;
    const currentAccentIdx = accentWordIdx++;
    return {
      ...w,
      riseStart,
      accentIdx: currentAccentIdx,
    };
  });

  const accentRiseEnd =
    accentCharCursor > 0
      ? accentStart + Math.max(0, accentCharCursor - 2) * LETTER_STAGGER + LETTER_DURATION
      : lastPlainCharFrame + LETTER_DURATION;

  const accentSweepBase = Math.max(accentStart + 4, accentRiseEnd - 5);
  const lastAccentIdx = Math.max(0, accentWordIdx - 1);
  const accentSweepDone =
    accentSweepBase +
    lastAccentIdx * ACCENT_SWEEP_WORD_STEP +
    ACCENT_SWEEP_DUR +
    ACCENT_SWEEP_HOLD +
    ACCENT_SWEEP_RETRACT;

  const bnStart = accentStart + 6;

  // Optional gentle horizontal settle when morphing in from the centered intro
  const introSettle = fromIntro ? easeOutProgress(frame, 2, 14) : 1;
  const introOffsetX = fromIntro ? interpolate(introSettle, [0, 1], [30, 0]) : 0;

  // Exit choreography over the last TRANSITION_FRAMES (18 frames):
  // 0..7f: brand selection sweep across all title words
  // 7..14f: whole text stack blurs up and out smoothly
  const exitStart = totalFrames - TRANSITION_FRAMES;
  const exitFrame = frame - exitStart;
  const isExiting = exitFrame >= 0;

  const exitOutP = isExiting
    ? interpolate(exitFrame, [EXIT_BLUR_START, EXIT_BLUR_START + EXIT_BLUR_FRAMES], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing: Easing.inOut(Easing.cubic),
      })
    : 0;
  const exitOpacity = 1 - exitOutP;
  const exitY = -exitOutP * 22;
  const exitBlur = exitOutP * 12;

  // Subtle blinking thin brand caret after the last title word during the hold
  const caretStart = accentSweepDone + 2;
  const showHoldCaret =
    !isExiting &&
    frame >= caretStart &&
    Math.floor((frame - caretStart) / CARET_BLINK_HALF_PERIOD) % 2 === 0;

  // Exit sweep timing distributed cleanly across all words over 0..EXIT_SWEEP_TOTAL
  const exitWordDur = Math.max(2, Math.ceil(EXIT_SWEEP_TOTAL / Math.max(1, words.length)) + 1);
  const exitWordStep =
    words.length > 1 ? (EXIT_SWEEP_TOTAL - exitWordDur) / (words.length - 1) : 0;

  return (
    <div
      style={{
        position: 'absolute',
        left: LEFT_COL_LEFT,
        top: STAGE_TOP,
        width: LEFT_COL_WIDTH,
        height: STAGE_HEIGHT - 36,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        opacity: exitOpacity,
        transform: `translate(${introOffsetX.toFixed(2)}px, ${exitY.toFixed(2)}px)`,
        filter: exitBlur > 0.15 ? `blur(${exitBlur.toFixed(2)}px)` : undefined,
      }}
    >
      {/* Mono kicker: typewriter with block cursor that blinks twice, then hides */}
      <div
        style={{
          marginBottom: 20,
          minHeight: 28,
        }}
      >
        <Typewriter
          text={kicker}
          startFrame={kickerStart}
          charsPerFrame={2}
          blinkFrames={6}
          cursorHideAfterBlinks={2}
          cursorColor={COLORS.brand}
          style={{
            fontFamily: FONTS.mono,
            fontSize: 22,
            fontWeight: 600,
            letterSpacing: '0.12em',
            lineHeight: 1.2,
            color: COLORS.sage,
          }}
        />
      </div>

      {/* Editorial title: per-letter MaskRise + brief SelectionSweep on accents + hold caret */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'baseline',
          columnGap: 16,
          rowGap: 10,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {wordMeta.map((word, idx) => {
          const isLastWord = idx === wordMeta.length - 1;
          const baseColor = word.accent ? COLORS.brand : COLORS.textPrimary;

          const wordTypography: React.CSSProperties = {
            fontFamily: word.accent ? FONTS.serif : FONTS.display,
            fontStyle: word.accent ? 'italic' : 'normal',
            fontWeight: word.accent ? 400 : 800,
            fontSize: word.accent ? 90 : 86,
            lineHeight: 1.02,
            letterSpacing: word.accent ? '-0.015em' : '-0.035em',
            paddingRight: word.accent ? 6 : 0,
          };

          const exitWordSweepStart = exitStart + Math.max(0, Math.round(idx * exitWordStep));
          const accentWordSweepStart = accentSweepBase + word.accentIdx * ACCENT_SWEEP_WORD_STEP;

          // Active sweep: exit sweep takes precedence once exiting; otherwise accent words run their brief enter sweep
          const useExitSweep = isExiting;
          const sweepStart = useExitSweep
            ? exitWordSweepStart
            : word.accent
              ? accentWordSweepStart
              : totalFrames + 100;
          const sweepDuration = useExitSweep ? exitWordDur : ACCENT_SWEEP_DUR;
          const sweepRetract = !useExitSweep;

          return (
            <span
              key={`${idx}-${word.text}`}
              style={{
                display: 'inline-flex',
                alignItems: 'baseline',
              }}
            >
              <SelectionSweep
                sweepStart={sweepStart}
                sweepDuration={sweepDuration}
                holdDuration={ACCENT_SWEEP_HOLD}
                retract={sweepRetract}
                retractDuration={ACCENT_SWEEP_RETRACT}
                baseColor={baseColor}
                coveredColor={COLORS.canvas}
                highlightColor={COLORS.brand}
                padX={6}
                padY={2}
                radius={6}
              >
                <MaskRise
                  text={word.text}
                  startFrame={word.riseStart}
                  stagger={LETTER_STAGGER}
                  letterDuration={LETTER_DURATION}
                  style={wordTypography}
                />
              </SelectionSweep>

              {/* Thin blinking brand caret after the last title word during the hold */}
              {isLastWord && (
                <span
                  aria-hidden="true"
                  style={{
                    display: 'inline-block',
                    width: 3,
                    height: 68,
                    marginLeft: 10,
                    borderRadius: 2,
                    backgroundColor: COLORS.brand,
                    opacity: showHoldCaret ? 0.92 : 0,
                    transform: 'translateY(8px)',
                    flexShrink: 0,
                  }}
                />
              )}
            </span>
          );
        })}
      </div>

      {/* Bangla subtitle: word-by-word blur-in (never split per letter) */}
      <div
        style={{
          marginTop: 26,
          display: 'flex',
          flexWrap: 'wrap',
          columnGap: 10,
          rowGap: 2,
          fontFamily: FONTS.bengali,
          fontSize: 36,
          fontWeight: 600,
          lineHeight: 1.48,
          color: COLORS.textSecondary,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {bnWords.map((word, idx) => {
          const start = bnStart + idx * BN_WORD_STAGGER;
          const p = easeOutProgress(frame, start, BN_WORD_DUR);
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
  );
};

export interface ProgressRailProps {
  /** 0-based active feature chapter index (0..4). */
  activeIndex: number;
  /** 0..1 completion progress within the active chapter. */
  progress: number;
  opacity?: number;
}

export const ProgressRail: React.FC<ProgressRailProps> = ({
  activeIndex,
  progress,
  opacity = 1,
}) => {
  if (opacity <= 0.005) {
    return null;
  }

  const clampedProgress = Math.max(0, Math.min(1, progress));

  return (
    <div
      style={{
        position: 'absolute',
        left: LEFT_COL_LEFT,
        top: STAGE_TOP + STAGE_HEIGHT - 8,
        width: LEFT_COL_WIDTH,
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        opacity,
        pointerEvents: 'none',
      }}
    >
      {Array.from({ length: FEATURE_CHAPTER_COUNT }, (_, idx) => {
        const isDone = idx < activeIndex;
        const isActive = idx === activeIndex;
        const fillPct = isDone ? 100 : isActive ? clampedProgress * 100 : 0;

        return (
          <div
            key={idx}
            style={{
              flex: 1,
              height: 5,
              borderRadius: 99,
              backgroundColor: 'rgba(184, 199, 191, 0.18)',
              overflow: 'hidden',
              position: 'relative',
            }}
          >
            {fillPct > 0.2 && (
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: `${fillPct.toFixed(2)}%`,
                  borderRadius: 99,
                  backgroundColor: isActive ? COLORS.brand : 'rgba(65, 183, 132, 0.45)',
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
};
