import '../fonts';
import React from 'react';
import { AbsoluteFill, Freeze, interpolate, Sequence, useCurrentFrame } from 'remotion';
import { BrandLockup } from '../landing/kit';
import { S2Kinetic } from '../landing/scenes/S2Kinetic';
import { S3Reads } from '../landing/scenes/S3Reads';
import { S4Mismatch } from '../landing/scenes/S4Mismatch';
import { S5Rules } from '../landing/scenes/S5Rules';
import { S6Ledger } from '../landing/scenes/S6Ledger';
import { S9Outro } from '../landing/scenes/S9Outro';
import { COLORS, EASE_OUT, FONTS } from '../theme';
import { CaptionBand } from './CaptionBand';
import {
  DESK_CHAPTERS,
  DeskChapter,
  deskDuration,
  deskHoldFrames,
  DeskSceneKey,
  deskStart,
} from './timeline';

type RenderableSceneKey = Exclude<DeskSceneKey, 'intro'>;

const SCENE_COMPONENTS: Record<RenderableSceneKey, React.FC> = {
  S2Kinetic,
  S3Reads,
  S4Mismatch,
  S5Rules,
  S6Ledger,
  S9Outro,
};

const OUTRO_FADE_FRAMES = 45;

const IntroCard: React.FC<{ chapter: DeskChapter; totalFrames: number }> = ({
  chapter,
  totalFrames,
}) => {
  const frame = useCurrentFrame();

  // Frame 0 is 100% plain COLORS.canvas for a seamless loop.
  const fadeIn = interpolate(frame, [0, 26], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT,
  });

  const dividerP = interpolate(frame, [16, 36], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT,
  });

  const enP = interpolate(frame, [20, 36], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT,
  });

  const bnP = interpolate(frame, [28, 44], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT,
  });

  const breatheScale = interpolate(frame, [0, totalFrames], [0.985, 1.015], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const enBlur = (1 - enP) * 12;
  const bnBlur = (1 - bnP) * 12;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.canvas,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      <AbsoluteFill
        style={{
          opacity: fadeIn,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {/* Architectural border matching landing scenes */}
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
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            padding: '0 96px',
            transform: `scale(${breatheScale.toFixed(4)})`,
          }}
        >
          <BrandLockup
            frame={frame}
            tileSize={136}
            wordFontSize={114}
            wordStartFrame={10}
            glintStartFrame={62}
            glintDuration={26}
            gap={32}
          />

          <div
            style={{
              marginTop: 44,
              width: 120,
              height: 4,
              borderRadius: 99,
              backgroundColor: COLORS.brand,
              opacity: dividerP,
              transform: `scaleX(${dividerP.toFixed(3)})`,
            }}
          />

          <div
            style={{
              marginTop: 40,
              fontFamily: FONTS.display,
              fontSize: 60,
              fontWeight: 700,
              letterSpacing: '-0.025em',
              lineHeight: 1.15,
              color: COLORS.textPrimary,
              fontVariantNumeric: 'tabular-nums',
              opacity: enP,
              transform: `translateY(${((1 - enP) * 14).toFixed(2)}px)`,
              filter: enBlur > 0.15 ? `blur(${enBlur.toFixed(2)}px)` : undefined,
            }}
          >
            {chapter.en}
          </div>

          <div
            style={{
              marginTop: 22,
              fontFamily: FONTS.bengali,
              fontSize: 44,
              fontWeight: 600,
              lineHeight: 1.35,
              color: COLORS.brand,
              fontVariantNumeric: 'tabular-nums',
              opacity: bnP,
              transform: `translateY(${((1 - bnP) * 14).toFixed(2)}px)`,
              filter: bnBlur > 0.15 ? `blur(${bnBlur.toFixed(2)}px)` : undefined,
            }}
          >
            {chapter.bn}
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const FeatureChapter: React.FC<{ chapter: DeskChapter }> = ({ chapter }) => {
  const Scene = SCENE_COMPONENTS[chapter.scene as RenderableSceneKey];
  const holdFrames = deskHoldFrames(chapter);
  const startOffset = chapter.sceneStartOffset ?? 0;
  const freezeFrame = startOffset + chapter.playFrames - 1;

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.canvas, overflow: 'hidden' }}>
      {/* Scaled 0.82 viewport clipped cleanly so scenes never bleed */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 20,
          width: 1920,
          height: 1080,
          transformOrigin: 'top center',
          transform: 'scale(0.82)',
          overflow: 'hidden',
          borderRadius: 24,
          border: `2px solid ${COLORS.border}`,
          boxSizing: 'border-box',
          backgroundColor: COLORS.canvas,
        }}
      >
        <Sequence from={0} durationInFrames={chapter.playFrames} name={`${chapter.id}-play`}>
          {startOffset > 0 ? (
            <Sequence from={-startOffset} layout="none">
              <Scene />
            </Sequence>
          ) : (
            <Scene />
          )}
        </Sequence>

        {holdFrames > 0 && (
          <Sequence
            from={chapter.playFrames}
            durationInFrames={holdFrames}
            name={`${chapter.id}-hold`}
          >
            <Freeze frame={freezeFrame}>
              <Scene />
            </Freeze>
          </Sequence>
        )}
      </div>

      {chapter.step !== null && (
        <CaptionBand step={chapter.step} en={chapter.en} bn={chapter.bn} />
      )}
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

  // Ask pill enters right after S9Outro's footer lands (~beat 4.1 -> frame ~116 after offset)
  const pillEnter = interpolate(frame, [116, 134], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT,
  });

  // Fade to plain COLORS.canvas over the last 45 frames so last frame matches frame 0
  const fadeToCanvas = interpolate(
    frame,
    [totalFrames - OUTRO_FADE_FRAMES, totalFrames - 1],
    [0, 1],
    {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    },
  );

  const pillBlur = (1 - pillEnter) * 10;

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.canvas, overflow: 'hidden' }}>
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
        <Sequence
          from={chapter.playFrames}
          durationInFrames={holdFrames}
          name="outro-hold"
        >
          <Freeze frame={freezeFrame}>
            <S9Outro />
          </Freeze>
        </Sequence>
      )}

      {/* Ask pill under S9Outro's lockup area */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 62,
          display: 'flex',
          justifyContent: 'center',
          pointerEvents: 'none',
          zIndex: 15,
          opacity: pillEnter,
          transform: `translateY(${((1 - pillEnter) * 16).toFixed(2)}px)`,
          filter: pillBlur > 0.15 ? `blur(${pillBlur.toFixed(2)}px)` : undefined,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 6,
            padding: '18px 46px',
            borderRadius: 999,
            backgroundColor: COLORS.surface,
            border: `2px solid ${COLORS.brand}`,
            boxShadow: '0 18px 48px rgba(0, 0, 0, 0.45)',
          }}
        >
          <div
            style={{
              fontFamily: FONTS.display,
              fontSize: 34,
              fontWeight: 700,
              letterSpacing: '-0.02em',
              lineHeight: 1.15,
              color: COLORS.textPrimary,
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
            }}
          >
            {chapter.en}
          </div>
          <div
            style={{
              fontFamily: FONTS.bengali,
              fontSize: 28,
              fontWeight: 600,
              lineHeight: 1.3,
              color: COLORS.brand,
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
            }}
          >
            {chapter.bn}
          </div>
        </div>
      </div>

      {/* Seamless fade to plain canvas over the last 45 frames */}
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

export const DeskLoop: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.canvas }}>
      {DESK_CHAPTERS.map((chapter, index) => {
        const from = deskStart(index);
        const duration = deskDuration(index);

        return (
          <Sequence key={chapter.id} from={from} durationInFrames={duration} name={chapter.id}>
            {chapter.scene === 'intro' ? (
              <IntroCard chapter={chapter} totalFrames={duration} />
            ) : chapter.scene === 'S9Outro' ? (
              <OutroChapter chapter={chapter} totalFrames={duration} />
            ) : (
              <FeatureChapter chapter={chapter} />
            )}
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
