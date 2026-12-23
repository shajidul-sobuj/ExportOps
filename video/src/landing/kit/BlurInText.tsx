import React from 'react';
import { interpolate } from 'remotion';
import { EASE_OUT } from '../../theme';

export interface BlurSegment {
  text: string;
  color?: string;
  fontFamily?: string;
  fontStyle?: 'normal' | 'italic';
  fontWeight?: number;
}

export interface BlurInTextProps {
  segments: BlurSegment[];
  frame: number;
  startFrame?: number;
  staggerFrames?: number;
  letterDuration?: number;
  maxBlur?: number;
  offsetY?: number;
  fontSize?: number;
  letterSpacing?: string;
  lineHeight?: number;
  style?: React.CSSProperties;
}

export const BlurInText: React.FC<BlurInTextProps> = ({
  segments,
  frame,
  startFrame = 0,
  staggerFrames = 2,
  letterDuration = 12,
  maxBlur = 12,
  offsetY = 8,
  fontSize = 72,
  letterSpacing = '-0.03em',
  lineHeight = 1.05,
  style,
}) => {
  let globalIdx = 0;

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'baseline',
        flexWrap: 'nowrap',
        fontSize,
        letterSpacing,
        lineHeight,
        ...style,
      }}
    >
      {segments.map((seg, segIdx) => {
        const chars = Array.from(seg.text);
        return (
          <span
            key={segIdx}
            style={{
              display: 'inline-flex',
              alignItems: 'baseline',
              color: seg.color,
              fontFamily: seg.fontFamily,
              fontStyle: seg.fontStyle,
              fontWeight: seg.fontWeight,
            }}
          >
            {chars.map((char, charIdx) => {
              const idx = globalIdx++;
              const localStart = startFrame + idx * staggerFrames;
              const p = interpolate(frame, [localStart, localStart + letterDuration], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
                easing: EASE_OUT,
              });
              const blur = (1 - p) * maxBlur;
              const y = (1 - p) * offsetY;

              return (
                <span
                  key={charIdx}
                  style={{
                    display: 'inline-block',
                    opacity: p,
                    transform: `translateY(${y.toFixed(2)}px)`,
                    filter: blur > 0.15 ? `blur(${blur.toFixed(2)}px)` : undefined,
                    whiteSpace: 'pre',
                  }}
                >
                  {char}
                </span>
              );
            })}
          </span>
        );
      })}
    </span>
  );
};
