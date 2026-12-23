import React from 'react';
import { interpolate } from 'remotion';
import { EASE_OUT } from '../../theme';

export interface LetterMorphProps {
  fromText: string;
  toText: string;
  frame: number;
  startFrame: number;
  duration?: number;
  fromFont: string;
  toFont: string;
  fromColor: string;
  toColor: string;
  fontSize?: number;
  style?: React.CSSProperties;
}

/**
 * Smooth script-safe letter morph (e.g. "English" -> "বাংলা").
 * Preserves Unicode conjunct shaping for Bengali by animating grapheme clusters / intact word
 * through a tight blur-scatter-resolve morph on the beat.
 */
export const LetterMorph: React.FC<LetterMorphProps> = ({
  fromText,
  toText,
  frame,
  startFrame,
  duration = 24,
  fromFont,
  toFont,
  fromColor,
  toColor,
  fontSize = 36,
  style,
}) => {
  const progress = interpolate(frame, [startFrame, startFrame + duration], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT,
  });

  const fromChars = Array.from(fromText);
  const outPhase = interpolate(progress, [0, 0.58], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const inPhase = interpolate(progress, [0.36, 1], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <span
      style={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        minWidth: fontSize * 3.8,
        height: fontSize * 1.45,
        ...style,
      }}
    >
      {/* Outgoing Latin letters scatter & dissolve */}
      {outPhase < 0.99 && (
        <span
          style={{
            position: 'absolute',
            display: 'inline-flex',
            fontFamily: fromFont,
            fontSize,
            fontWeight: 700,
            color: fromColor,
            letterSpacing: '-0.02em',
          }}
        >
          {fromChars.map((ch, idx) => {
            const centerOffset = idx - (fromChars.length - 1) / 2;
            const localOut = interpolate(
              outPhase,
              [idx * 0.04, Math.min(1, 0.65 + idx * 0.05)],
              [0, 1],
              { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
            );
            const dx = centerOffset * localOut * -7;
            const dy = (idx % 2 === 0 ? -1 : 1) * localOut * 6;
            const blur = localOut * 10;
            return (
              <span
                key={idx}
                style={{
                  display: 'inline-block',
                  opacity: 1 - localOut,
                  transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${(1 - localOut * 0.14).toFixed(3)})`,
                  filter: blur > 0.15 ? `blur(${blur.toFixed(2)}px)` : undefined,
                }}
              >
                {ch}
              </span>
            );
          })}
        </span>
      )}

      {/* Incoming Bengali script resolves intact (preserving conjunct shaping!) */}
      {inPhase > 0.01 && (
        <span
          style={{
            position: 'absolute',
            display: 'inline-block',
            fontFamily: toFont,
            fontSize: fontSize * 1.05,
            fontWeight: 700,
            color: toColor,
            opacity: inPhase,
            transform: `scale(${(0.88 + inPhase * 0.12).toFixed(3)}) translateY(${((1 - inPhase) * 6).toFixed(1)}px)`,
            filter: inPhase < 0.99 ? `blur(${((1 - inPhase) * 11).toFixed(2)}px)` : undefined,
            letterSpacing: '0em',
          }}
        >
          {toText}
        </span>
      )}
    </span>
  );
};
