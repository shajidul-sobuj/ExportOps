import React from 'react';
import { interpolate } from 'remotion';
import { EASE_OUT, FONTS } from '../../theme';

export interface OdometerProps {
  /** Current animated numeric value (smoothly interpolated externally or via from/to). */
  value?: number;
  /** Or animate internally from `from` -> `to` over [startFrame, startFrame + duration]. */
  from?: number;
  to?: number;
  frame?: number;
  startFrame?: number;
  duration?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: number;
  color?: string;
  /** Extra full vertical revolutions per digit for dramatic roll (e.g. for S7Numbers). */
  rollCycles?: number;
  staggerPerDigit?: number;
}

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

function formatFixedNumber(val: number, decimals: number): string {
  return val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/**
 * True vertical rolling digit odometer.
 * Supports two modes:
 * 1) Continuous numeric counting (`from` -> `to` with rolling fractional transitions per digit),
 * 2) Target-digit mechanical wheel roll (`rollCycles > 0`, ideal for monumental stats like 28, 5, 2).
 */
export const Odometer: React.FC<OdometerProps> = ({
  value,
  from = 0,
  to = 0,
  frame = 0,
  startFrame = 0,
  duration = 30,
  decimals = 0,
  prefix = '',
  suffix = '',
  fontSize = 64,
  fontFamily = FONTS.mono,
  fontWeight = 700,
  color = '#FFFFFF',
  rollCycles = 0,
  staggerPerDigit = 0,
}) => {
  const lineHeight = Math.round(fontSize * 1.12);

  // Mode B: Mechanical wheel roll to fixed target string (used for S7 & S5 exact digit roll)
  if (rollCycles > 0) {
    const targetStr = formatFixedNumber(to, decimals);
    const fromStr = formatFixedNumber(from, decimals).padStart(targetStr.length, '0');
    const chars = targetStr.split('');
    let digitIdx = 0;

    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'baseline',
          fontFamily,
          fontSize,
          fontWeight,
          color,
          fontVariantNumeric: 'tabular-nums',
          lineHeight: `${lineHeight}px`,
        }}
      >
        {prefix && <span>{prefix}</span>}
        {chars.map((ch, idx) => {
          const isDigit = ch >= '0' && ch <= '9';
          if (!isDigit) {
            return (
              <span key={`sep-${idx}`} style={{ display: 'inline-block', lineHeight: `${lineHeight}px` }}>
                {ch}
              </span>
            );
          }

          const myDigitIndex = digitIdx++;
          const startDigit = fromStr[idx] && fromStr[idx] >= '0' && fromStr[idx] <= '9' ? Number(fromStr[idx]) : 0;
          const endDigit = Number(ch);
          const localStart = startFrame + myDigitIndex * staggerPerDigit;
          const t = interpolate(frame, [localStart, localStart + Math.max(1, duration)], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
            easing: EASE_OUT,
          });

          const totalSteps = rollCycles * 10 + ((endDigit - startDigit + 10) % 10);
          const currentStep = startDigit + totalSteps * t;
          const wrapped = ((currentStep % 10) + 10) % 10;
          // Velocity proxy for subtle vertical motion blur mid-roll
          const vel = t > 0.02 && t < 0.94 ? (1 - t) * 1.6 : 0;

          // Render 0..9 twice so seamless wrap at 9->0 never jumps
          const strip = [...DIGITS, ...DIGITS];

          return (
            <span
              key={`d-${idx}`}
              style={{
                display: 'inline-block',
                height: lineHeight,
                overflow: 'hidden',
                verticalAlign: 'bottom',
                position: 'relative',
              }}
            >
              <span
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  transform: `translateY(${(-wrapped * lineHeight).toFixed(2)}px)`,
                  filter: vel > 0.35 ? `blur(${Math.min(1.6, vel * 0.7).toFixed(2)}px)` : undefined,
                }}
              >
                {strip.map((d, i) => (
                  <span
                    key={i}
                    style={{
                      display: 'block',
                      height: lineHeight,
                      lineHeight: `${lineHeight}px`,
                      textAlign: 'center',
                    }}
                  >
                    {d}
                  </span>
                ))}
              </span>
            </span>
          );
        })}
        {suffix && <span>{suffix}</span>}
      </span>
    );
  }

  // Mode A: Smooth numeric interpolation with rolling decimal/integer digits
  const numericVal =
    value !== undefined
      ? value
      : interpolate(frame, [startFrame, startFrame + Math.max(1, duration)], [from, to], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: EASE_OUT,
        });

  const formatted = formatFixedNumber(numericVal, decimals);

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'baseline',
        fontFamily,
        fontSize,
        fontWeight,
        color,
        fontVariantNumeric: 'tabular-nums',
        lineHeight: `${lineHeight}px`,
      }}
    >
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
};
