import React from 'react';
import { useCurrentFrame } from 'remotion';
import { COLORS } from '../../theme';

export interface TypewriterProps {
  text: string;
  startFrame: number;
  /** Characters revealed per frame (default 2). */
  charsPerFrame?: number;
  /** Half-period of the post-typing cursor blink in frames (default 6). */
  blinkFrames?: number;
  /** If set, the block cursor blinks this many times after typing finishes, then hides. */
  cursorHideAfterBlinks?: number;
  /** Block cursor fill color (default COLORS.brand). */
  cursorColor?: string;
  style?: React.CSSProperties;
}

export const Typewriter: React.FC<TypewriterProps> = ({
  text,
  startFrame,
  charsPerFrame = 2,
  blinkFrames = 6,
  cursorHideAfterBlinks,
  cursorColor = COLORS.brand,
  style,
}) => {
  const frame = useCurrentFrame();
  const chars = Array.from(text);
  const elapsed = frame - startFrame;

  const isStarted = elapsed >= 0;
  const revealedCount = isStarted
    ? Math.min(chars.length, Math.max(0, Math.floor(elapsed * charsPerFrame)))
    : 0;
  const visibleText = chars.slice(0, revealedCount).join('');

  const typingFrames = Math.ceil(chars.length / Math.max(0.1, charsPerFrame));
  const doneFrame = startFrame + typingFrames;

  let showCursor = false;
  if (isStarted) {
    if (frame < doneFrame) {
      showCursor = true;
    } else {
      const post = frame - doneFrame;
      const cycle = Math.max(1, blinkFrames) * 2;
      if (cursorHideAfterBlinks === undefined || post < cursorHideAfterBlinks * cycle) {
        // Off -> On -> Off -> On so each blink reads clearly before hiding.
        showCursor = Math.floor(post / Math.max(1, blinkFrames)) % 2 === 1;
      }
    }
  }

  return (
    <span
      style={{
        position: 'relative',
        display: 'inline-block',
        fontVariantNumeric: 'tabular-nums',
        ...style,
      }}
    >
      {/* Reserve final text + cursor box so centered or stacked layouts never jump */}
      <span aria-hidden="true" style={{ visibility: 'hidden', whiteSpace: 'pre' }}>
        {text}
        <span
          style={{
            display: 'inline-block',
            width: '0.58em',
            marginLeft: '0.08em',
          }}
        />
      </span>

      {/* Live typed overlay */}
      <span
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          whiteSpace: 'pre',
        }}
      >
        {visibleText}
        {showCursor && (
          <span
            style={{
              display: 'inline-block',
              width: '0.56em',
              height: '0.9em',
              marginLeft: '0.08em',
              verticalAlign: '-0.1em',
              borderRadius: 2,
              backgroundColor: cursorColor,
            }}
          />
        )}
      </span>
    </span>
  );
};
