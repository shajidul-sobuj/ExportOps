import '../fonts';
import React from 'react';
import { AbsoluteFill, Freeze, interpolate, Sequence, useCurrentFrame } from 'remotion';
import { easeOutProgress } from '../landing/kit';
import { S2Kinetic } from '../landing/scenes/S2Kinetic';
import { S3Reads } from '../landing/scenes/S3Reads';
import { S4Mismatch } from '../landing/scenes/S4Mismatch';
import { S5Rules } from '../landing/scenes/S5Rules';
import { S6Ledger } from '../landing/scenes/S6Ledger';
import { S9Outro } from '../landing/scenes/S9Outro';
import { COLORS, EASE_OUT, FONTS } from '../theme';
import { ChapterText, ProgressRail } from './ChapterText';
import { Intro } from './Intro';
import { Stage } from './Stage';
import {
  DESK_CHAPTERS,
  DeskChapter,
  deskDuration,
  deskHoldFrames,
  DeskSceneKey,
  deskStart,
  OUTRO_FADE_FRAMES,
  STAGE_OVERLAP,
} from './timeline';

type FeatureSceneKey = Exclude<DeskSceneKey, 'intro' | 'S9Outro'>;

const FEATURE_SCENES: Record<FeatureSceneKey, React.FC> = {
  S2Kinetic,
  S3Reads,
  S4Mismatch,
  S5Rules,
  S6Ledger,
};

const FeatureChapter: React.FC<{
  chapter: DeskChapter;
  totalFrames: number;
  isFirstFeature: boolean;
}> = ({ chapter, totalFrames, isFirstFeature }) => {
  const Scene = FEATURE_SCENES[chapter.scene as FeatureSceneKey];
  const holdFrames = deskHoldFrames(chapter);

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {chapter.kicker !== null && (
        <ChapterText
          kicker={chapter.kicker}
          title={chapter.title}
          bn={chapter.bn}
          totalFrames={totalFrames}
          enterDelay={6}
          fromIntro={isFirstFeature}
        />
      )}

      <Stage
        scene={Scene}
        playFrames={chapter.playFrames}
        holdFrames={holdFrames}
        sceneStartOffset={chapter.sceneStartOffset}
        enterMode={isFirstFeature ? 'fromRight' : 'crossfade'}
        exitMode="crossfade"
        name={chapter.id}
      />
    </AbsoluteFill>
  );
};

const OutroChapter: React.FC<{ chapter: DeskChapter; totalFrames: number }> = ({
  chapter,
  totalFrames,
}) => {
  const frame = useCurrentFrame();
  const holdFrames = deskHoldFrames(chapter);
  const startOffset = chapter.sceneStartOffset ?? 0;
  const freezeFrame = startOffset + chapter.playFrames - 1;

  // Smooth fade-in over STAGE_OVERLAP frames so chapter 5 dissolves seamlessly into S9Outro
  const enterOpacity = easeOutProgress(frame, 0, STAGE_OVERLAP);

  // Ask pill enters right after S9Outro's footer lands (~beat 3.75 -> frame ~112 after offset 6)
  const pillEnter = interpolate(frame, [118, 134], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT,
  });
  const pillBlur = (1 - pillEnter) * 10;

  // Fade to plain COLORS.canvas over the last OUTRO_FADE_FRAMES (20 frames); last frame is 100% canvas
  const fadeToCanvas = interpolate(
    frame,
    [totalFrames - OUTRO_FADE_FRAMES, totalFrames - 1],
    [0, 1],
    {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    },
  );

  return (
    <AbsoluteFill style={{ opacity: enterOpacity, overflow: 'hidden' }}>
      <Sequence from={0} durationInFrames={chapter.playFrames} name="outro-play">
        {startOffset > 0 ? (
          <Sequence from={-startOffset} layout="none">
            <S9Outro />
          </Sequence>
        ) : (
          <S9Outro />
        )}
      </Sequence>

      {holdFrames > 0 && (
        <Sequence from={chapter.playFrames} durationInFrames={holdFrames} name="outro-hold">
          <Freeze frame={freezeFrame}>
            <S9Outro />
          </Freeze>
        </Sequence>
      )}

      {/* Ask pill cleanly below S9Outro's footer note */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 68,
          display: 'flex',
          justifyContent: 'center',
          pointerEvents: 'none',
          zIndex: 15,
          opacity: pillEnter,
          transform: `translateY(${((1 - pillEnter) * 14).toFixed(2)}px)`,
          filter: pillBlur > 0.15 ? `blur(${pillBlur.toFixed(2)}px)` : undefined,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 6,
            padding: '16px 44px',
            borderRadius: 999,
            backgroundColor: COLORS.surface,
            border: `2px solid ${COLORS.brand}`,
            boxShadow: '0 18px 48px rgba(0, 0, 0, 0.48)',
          }}
        >
          <div
            style={{
              fontFamily: FONTS.display,
              fontSize: 32,
              fontWeight: 700,
              letterSpacing: '-0.02em',
              lineHeight: 1.15,
              color: COLORS.textPrimary,
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
            }}
          >
            {chapter.pillEn}
          </div>
          <div
            style={{
              fontFamily: FONTS.bengali,
              fontSize: 28,
              fontWeight: 600,
              lineHeight: 1.35,
              color: COLORS.brand,
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
            }}
          >
            {chapter.bn}
          </div>
        </div>
      </div>

      {/* Seamless fade to plain canvas over the last 20 frames */}
      {fadeToCanvas > 0 && (
        <AbsoluteFill
          style={{
            backgroundColor: COLORS.canvas,
            opacity: fadeToCanvas,
            pointerEvents: 'none',
            zIndex: 30,
          }}
        />
      )}
    </AbsoluteFill>
  );
};

const PinnedProgressRail: React.FC = () => {
  const frame = useCurrentFrame();

  const featureIndices = DESK_CHAPTERS.map((c, idx) => ({ c, idx })).filter(
    ({ c }) => c.chapterIndex !== null,
  );
  if (featureIndices.length === 0) {
    return null;
  }

  const firstIdx = featureIndices[0].idx;
  const lastIdx = featureIndices[featureIndices.length - 1].idx;
  const railStart = deskStart(firstIdx);
  const railEnd = deskStart(lastIdx) + deskDuration(lastIdx);

  if (frame < railStart || frame >= railEnd) {
    return null;
  }

  const railIn = easeOutProgress(frame, railStart + 4, 12);
  const railOut = 1 - easeOutProgress(frame, railEnd - 12, 8);
  const opacity = railIn * railOut;

  // Determine the current feature chapter (switches as the new chapter starts)
  let activeFeature = featureIndices[0];
  for (const item of featureIndices) {
    if (frame >= deskStart(item.idx)) {
      activeFeature = item;
    }
  }

  const chStart = deskStart(activeFeature.idx);
  const chDur = deskDuration(activeFeature.idx);
  // Active bar fills cleanly over the non-overlapping span so it reaches 100% right before the handoff
  const fillSpan = Math.max(1, chDur - STAGE_OVERLAP);
  const progress = Math.max(0, Math.min(1, (frame - chStart) / fillSpan));

  return (
    <ProgressRail
      activeIndex={activeFeature.c.chapterIndex ?? 0}
      progress={progress}
      opacity={opacity}
    />
  );
};

export const DeskLoop: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.canvas }}>
      {DESK_CHAPTERS.map((chapter, index) => {
        const from = deskStart(index);
        const duration = deskDuration(index);

        return (
          <Sequence key={chapter.id} from={from} durationInFrames={duration} name={chapter.id}>
            {chapter.scene === 'intro' ? (
              <Intro totalFrames={duration} />
            ) : chapter.scene === 'S9Outro' ? (
              <OutroChapter chapter={chapter} totalFrames={duration} />
            ) : (
              <FeatureChapter
                chapter={chapter}
                totalFrames={duration}
                isFirstFeature={chapter.chapterIndex === 0}
              />
            )}
          </Sequence>
        );
      })}

      {/* Pinned 5-bar progress rail across feature chapters 1..5 */}
      <PinnedProgressRail />
    </AbsoluteFill>
  );
};
