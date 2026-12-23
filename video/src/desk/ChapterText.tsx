import React from 'react';
import { Easing, interpolate, useCurrentFrame } from 'remotion';
import { easeOutProgress } from '../landing/kit';
import { COLORS, FONTS } from '../theme';
import { STAGE_HEIGHT, STAGE_LEFT, STAGE_TOP } from './Stage';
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
  /** Local frame when the kicker begins blurring in (default 6 so old text clears first). */
  enterDelay?: number;
  /** Set true on chapter 1 when morphing in from the intro card. */
  fromIntro?: boolean;
}

const ENTER_BLUR_FRAMES = 10;
const WORD_STAGGER = 3;
const SELECTION_SWEEP_FRAMES = 7;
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

  // Enter choreography: kicker -> title word by word (+4f) -> Bangla (+4f)
  const kickerStart = enterDelay;
  const titleStart = enterDelay + 4;
  const bnStart = titleStart + Math.max(4, (words.length - 1) * WORD_STAGGER + 4);

  const kickerIn = easeOutProgress(frame, kickerStart, ENTER_BLUR_FRAMES);
  const bnIn = easeOutProgress(frame, bnStart, ENTER_BLUR_FRAMES);

  // Optional gentle horizontal settle when morphing in from the centered intro
  const introSettle = fromIntro ? easeOutProgress(frame, 2, 14) : 1;
  const introOffsetX = fromIntro ? interpolate(introSettle, [0, 1], [30, 0]) : 0;

  // Exit choreography over the last TRANSITION_FRAMES (18 frames):
  // 0..7f: brand "text-selection" highlight sweep across the title
  // 7..16f: whole text stack blurs up and out smoothly
  const exitStart = totalFrames - TRANSITION_FRAMES;
  const exitFrame = frame - exitStart;
  const isExiting = exitFrame >= 0;

  const sweepP = isExiting ? easeOutProgress(exitFrame, 0, SELECTION_SWEEP_FRAMES) : 0;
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

  const kickerBlur = (1 - kickerIn) * 10;
  const bnBlur = (1 - bnIn) * 10;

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
      {/* Mono kicker */}
      <div
        style={{
          fontFamily: FONTS.mono,
          fontSize: 22,
          fontWeight: 600,
          letterSpacing: '0.12em',
          lineHeight: 1.2,
          color: COLORS.sage,
          fontVariantNumeric: 'tabular-nums',
          marginBottom: 20,
          opacity: kickerIn,
          transform: `translateY(${((1 - kickerIn) * 10).toFixed(2)}px)`,
          filter: kickerBlur > 0.15 ? `blur(${kickerBlur.toFixed(2)}px)` : undefined,
        }}
      >
        {kicker}
      </div>

      {/* Editorial title: Bricolage 800 + Instrument Serif italic 400 brand accents */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'baseline',
          columnGap: 16,
          rowGap: 4,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {words.map((word, idx) => {
          const wordStart = titleStart + idx * WORD_STAGGER;
          const wordIn = easeOutProgress(frame, wordStart, ENTER_BLUR_FRAMES);
          const wordBlur = (1 - wordIn) * 12;

          // Per-word left-to-right text-selection highlight sweep during exit
          const rawSel = isExiting ? sweepP * words.length - idx : 0;
          const wordSel = Math.max(0, Math.min(1, rawSel));
          const isActiveCaret =
            isExiting &&
            ((wordSel > 0.04 && wordSel < 0.99) ||
              (idx === words.length - 1 && wordSel >= 0.99));

          return (
            <span
              key={`${idx}-${word.text}`}
              style={{
                position: 'relative',
                display: 'inline-block',
                fontFamily: word.accent ? FONTS.serif : FONTS.display,
                fontStyle: word.accent ? 'italic' : 'normal',
                fontWeight: word.accent ? 400 : 800,
                fontSize: word.accent ? 90 : 86,
                lineHeight: 1.02,
                letterSpacing: word.accent ? '-0.015em' : '-0.035em',
                color: word.accent ? COLORS.brand : COLORS.textPrimary,
                paddingRight: word.accent ? 6 : 0,
                opacity: wordIn,
                transform: `translateY(${((1 - wordIn) * 14).toFixed(2)}px)`,
                filter: wordBlur > 0.15 ? `blur(${wordBlur.toFixed(2)}px)` : undefined,
              }}
            >
              {/* Brand text-selection highlight background (bridges column gap smoothly) */}
              {wordSel > 0.01 && (
                <span
                  style={{
                    position: 'absolute',
                    left: -8,
                    right: -8,
                    top: 3,
                    bottom: 2,
                    borderRadius: 6,
                    backgroundColor: 'rgba(65, 183, 132, 0.28)',
                    transformOrigin: 'left center',
                    transform: `scaleX(${wordSel.toFixed(4)})`,
                    pointerEvents: 'none',
                  }}
                />
              )}

              {/* Crisp caret edge leading the selection sweep */}
              {isActiveCaret && (
                <span
                  style={{
                    position: 'absolute',
                    top: 2,
                    bottom: 1,
                    left: `calc(${(wordSel * 100).toFixed(2)}% + ${((wordSel - 0.5) * 16).toFixed(1)}px)`,
                    width: 3,
                    borderRadius: 2,
                    backgroundColor: COLORS.brand,
                    pointerEvents: 'none',
                  }}
                />
              )}

              <span style={{ position: 'relative', zIndex: 1 }}>{word.text}</span>
            </span>
          );
        })}
      </div>

      {/* Bangla subtitle */}
      <div
        style={{
          marginTop: 26,
          fontFamily: FONTS.bengali,
          fontSize: 36,
          fontWeight: 600,
          lineHeight: 1.48,
          color: COLORS.textSecondary,
          fontVariantNumeric: 'tabular-nums',
          opacity: bnIn,
          transform: `translateY(${((1 - bnIn) * 12).toFixed(2)}px)`,
          filter: bnBlur > 0.15 ? `blur(${bnBlur.toFixed(2)}px)` : undefined,
        }}
      >
        {bn}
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
