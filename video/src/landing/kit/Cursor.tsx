import React from 'react';
import { interpolate } from 'remotion';
import { COLORS, EASE_OUT } from '../../theme';

export interface CursorKeyframe {
  frame: number;
  x: number;
  y: number;
  click?: boolean;
}

export interface CursorProps {
  frame: number;
  keyframes: CursorKeyframe[];
  opacity?: number;
  attachedBadge?: React.ReactNode;
}

export const Cursor: React.FC<CursorProps> = ({
  frame,
  keyframes,
  opacity = 1,
  attachedBadge,
}) => {
  if (keyframes.length === 0 || opacity <= 0.01) {
    return null;
  }

  let x = keyframes[0].x;
  let y = keyframes[0].y;
  let speed = 0;

  if (frame >= keyframes[keyframes.length - 1].frame) {
    x = keyframes[keyframes.length - 1].x;
    y = keyframes[keyframes.length - 1].y;
  } else {
    for (let i = 0; i < keyframes.length - 1; i++) {
      const a = keyframes[i];
      const b = keyframes[i + 1];
      if (frame >= a.frame && frame <= b.frame) {
        const span = Math.max(1, b.frame - a.frame);
        const t = interpolate(frame, [a.frame, b.frame], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: EASE_OUT,
        });
        x = a.x + (b.x - a.x) * t;
        y = a.y + (b.y - a.y) * t;
        const dist = Math.hypot(b.x - a.x, b.y - a.y);
        // Approximate instantaneous velocity peak for subtle motion blur
        speed = (dist / span) * (1 - t) * 2.2;
        break;
      }
    }
  }

  // Click press scale & ripple
  let pressScale = 1;
  let rippleProgress = -1;
  for (const kf of keyframes) {
    if (kf.click && frame >= kf.frame && frame <= kf.frame + 18) {
      const dt = frame - kf.frame;
      if (dt <= 8) {
        pressScale = interpolate(dt, [0, 3, 8], [1, 0.84, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
      }
      rippleProgress = dt / 18;
    }
  }

  const blurPx = Math.min(2.4, Math.max(0, (speed - 14) * 0.08));

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`,
        opacity,
        pointerEvents: 'none',
        zIndex: 40,
      }}
    >
      {rippleProgress >= 0 && rippleProgress < 1 && (
        <div
          style={{
            position: 'absolute',
            left: -32,
            top: -32,
            width: 64,
            height: 64,
            borderRadius: 999,
            border: `2.5px solid ${COLORS.brand}`,
            transform: `scale(${(0.35 + rippleProgress * 1.15).toFixed(3)})`,
            opacity: (1 - rippleProgress) * 0.85,
          }}
        />
      )}

      {attachedBadge && (
        <div
          style={{
            position: 'absolute',
            left: 30,
            top: 24,
          }}
        >
          {attachedBadge}
        </div>
      )}

      <svg
        width={44}
        height={50}
        viewBox="0 0 28 32"
        fill="none"
        style={{
          transform: `scale(${pressScale.toFixed(3)})`,
          transformOrigin: '2px 2px',
          filter:
            blurPx > 0.25
              ? `blur(${blurPx.toFixed(2)}px) drop-shadow(0 8px 16px rgba(0,0,0,0.48))`
              : 'drop-shadow(0 8px 16px rgba(0,0,0,0.48))',
        }}
      >
        <path
          d="M3 2.5L23.5 15.2L14.2 17.3L9.8 26.2L3 2.5Z"
          fill="#FFFFFF"
          stroke="#0c1814"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};
