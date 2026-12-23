import React from 'react';
import { Easing, interpolate, useCurrentFrame } from 'remotion';
import { EASE_OUT } from '../../theme';

export interface SlotWordProps {
  children: React.ReactNode;
  /** Frame when the word slides up into view from below. */
  enterFrame: number;
  /** Duration of the slide-in in frames (default 6). */
  enterDuration?: number;
  /** Optional frame when the word slides upward out of view. */
  exitFrame?: number;
  /** Duration of the slide-out in frames (default 6). */
  exitDuration?: number;
  /** Top mask padding in px to protect ascenders (default 20). */
  maskPaddingTop?: number;
  /** Bottom mask padding in px to protect descenders & Bengali vowel signs (default 34). */
  maskPaddingBottom?: number;
  style?: React.CSSProperties;
}

/**
 * Vertical slot-machine mask slide: enters from below (100% -> 0) inside an overflow-hidden
 * line box and optionally exits upward (0 -> -100%) the same way.
 */
export const SlotWord: React.FC<SlotWordProps> = ({
  children,
  enterFrame,
  enterDuration = 6,
  exitFrame,
  exitDuration = 6,
  maskPaddingTop = 20,
  maskPaddingBottom = 34,
  style,
}) => {
  const frame = useCurrentFrame();

  if (frame < enterFrame) {
    return null;
  }
  if (exitFrame !== undefined && frame >= exitFrame + exitDuration) {
    return null;
  }

  const inP = interpolate(frame, [enterFrame, enterFrame + Math.max(1, enterDuration)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT,
  });

  const outP =
    exitFrame !== undefined
      ? interpolate(frame, [exitFrame, exitFrame + Math.max(1, exitDuration)], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.inOut(Easing.cubic),
        })
      : 0;

  // 118% clears both top and bottom mask padding cleanly without peeking
  const translateY = (1 - inP) * 118 - outP * 118;
  const opacity = inP <= 0.001 ? 0 : 1;

  return (
    <div
      style={{
        overflow: 'hidden',
        paddingTop: maskPaddingTop,
        paddingBottom: maskPaddingBottom,
        marginTop: -maskPaddingTop,
        marginBottom: -maskPaddingBottom,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        ...style,
      }}
    >
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'baseline',
          transform: `translateY(${translateY.toFixed(2)}%)`,
          opacity,
        }}
      >
        {children}
      </div>
    </div>
  );
};
