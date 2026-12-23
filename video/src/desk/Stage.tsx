import React from 'react';
import { Easing, Freeze, interpolate, Sequence, useCurrentFrame } from 'remotion';
import { easeOutProgress } from '../landing/kit';
import { COLORS } from '../theme';
import { STAGE_OVERLAP } from './timeline';

export const STAGE_SCALE = 0.62;
export const STAGE_WIDTH = Math.round(1920 * STAGE_SCALE); // 1190
export const STAGE_HEIGHT = Math.round(1080 * STAGE_SCALE); // 670
export const STAGE_RIGHT = 100;
export const STAGE_LEFT = 1920 - STAGE_RIGHT - STAGE_WIDTH; // 630
export const STAGE_TOP = Math.round((1080 - STAGE_HEIGHT) / 2); // 205

export interface StageProps {
  scene: React.FC;
  playFrames: number;
  holdFrames: number;
  sceneStartOffset?: number;
  enterMode?: 'crossfade' | 'fromRight';
  exitMode?: 'crossfade' | 'none';
  name: string;
}

const FROM_RIGHT_FRAMES = 16;

export const Stage: React.FC<StageProps> = ({
  scene: Scene,
  playFrames,
  holdFrames,
  sceneStartOffset = 0,
  enterMode = 'crossfade',
  exitMode = 'crossfade',
  name,
}) => {
  const frame = useCurrentFrame();
  const totalFrames = playFrames + holdFrames;
  const freezeFrame = sceneStartOffset + playFrames - 1;

  // Enter animation
  let inOpacity = 1;
  let inScale = 1;
  let inX = 0;

  if (enterMode === 'fromRight') {
    const p = easeOutProgress(frame, 0, FROM_RIGHT_FRAMES);
    inOpacity = p;
    inScale = interpolate(p, [0, 1], [0.9, 1]);
    inX = interpolate(p, [0, 1], [110, 0]);
  } else {
    const scaleP = easeOutProgress(frame, 0, STAGE_OVERLAP);
    inOpacity = interpolate(frame, [0, STAGE_OVERLAP], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.inOut(Easing.quad),
    });
    inScale = interpolate(scaleP, [0, 1], [1.02, 1]);
  }

  // Exit animation over the final STAGE_OVERLAP (12) frames
  let outOpacity = 1;
  let outScale = 1;
  let outBlur = 0;

  if (exitMode === 'crossfade') {
    const exitStart = totalFrames - STAGE_OVERLAP;
    const motionP = easeOutProgress(frame, exitStart, STAGE_OVERLAP);
    const fadeP = interpolate(frame, [exitStart, exitStart + STAGE_OVERLAP], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.inOut(Easing.quad),
    });
    outOpacity = 1 - fadeP;
    outScale = interpolate(motionP, [0, 1], [1, 0.97]);
    outBlur = fadeP * 10;
  }

  const opacity = inOpacity * outOpacity;
  const scale = inScale * outScale;

  return (
    <div
      style={{
        position: 'absolute',
        left: STAGE_LEFT,
        top: STAGE_TOP,
        width: STAGE_WIDTH,
        height: STAGE_HEIGHT,
        opacity,
        transform: `translateX(${inX.toFixed(2)}px) scale(${scale.toFixed(4)})`,
        transformOrigin: 'center center',
        filter: outBlur > 0.15 ? `blur(${outBlur.toFixed(2)}px)` : undefined,
        borderRadius: 28,
        border: `1.5px solid ${COLORS.border}`,
        boxShadow: '0 28px 80px rgba(0, 0, 0, 0.52), 0 4px 18px rgba(0, 0, 0, 0.34)',
        overflow: 'hidden',
        boxSizing: 'border-box',
        backgroundColor: COLORS.canvas,
      }}
    >
      <div
        style={{
          width: 1920,
          height: 1080,
          transform: `scale(${STAGE_SCALE})`,
          transformOrigin: 'top left',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <Sequence from={0} durationInFrames={playFrames} name={`${name}-play`}>
          {sceneStartOffset > 0 ? (
            <Sequence from={-sceneStartOffset} layout="none">
              <Scene />
            </Sequence>
          ) : (
            <Scene />
          )}
        </Sequence>

        {holdFrames > 0 && (
          <Sequence from={playFrames} durationInFrames={holdFrames} name={`${name}-hold`}>
            <Freeze frame={freezeFrame}>
              <Scene />
            </Freeze>
          </Sequence>
        )}
      </div>
    </div>
  );
};
