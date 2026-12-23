import React from 'react';
import { COLORS, FONTS } from '../../theme';

export interface BarProps {
  label: string;
  valueText: string;
  percentText?: string;
  /** Current fill ratio in [0, 1] relative to full track width. */
  fillRatio: number;
  /** Optional dashed threshold marker in [0, 1] relative to full track width. */
  thresholdRatio?: number;
  thresholdLabel?: string;
  tone?: 'brand' | 'error' | 'warn';
  height?: number;
  labelSize?: number;
  valueSize?: number;
  percentSize?: number;
  thresholdSize?: number;
  rightSlot?: React.ReactNode;
  style?: React.CSSProperties;
}

export const Bar: React.FC<BarProps> = ({
  label,
  valueText,
  percentText,
  fillRatio,
  thresholdRatio,
  thresholdLabel,
  tone = 'brand',
  height = 30,
  labelSize = 34,
  valueSize = 30,
  percentSize = 34,
  thresholdSize = 20,
  rightSlot,
  style,
}) => {
  const clamped = Math.max(0, Math.min(1, fillRatio));
  const fillColor =
    tone === 'error'
      ? COLORS.error
      : tone === 'warn'
        ? COLORS.warn
        : COLORS.brand;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, ...style }}>
      {/* Top metadata row */}
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: 20,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 20, minWidth: 0 }}>
          <span
            style={{
              fontFamily: FONTS.display,
              fontSize: labelSize,
              fontWeight: 700,
              color: COLORS.textPrimary,
              letterSpacing: '-0.02em',
              whiteSpace: 'nowrap',
            }}
          >
            {label}
          </span>
          <span
            style={{
              fontFamily: FONTS.mono,
              fontSize: valueSize,
              fontWeight: 700,
              color: tone === 'error' ? COLORS.error : COLORS.textSecondary,
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
            }}
          >
            {valueText}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexShrink: 0 }}>
          {percentText && (
            <span
              style={{
                fontFamily: FONTS.mono,
                fontSize: percentSize,
                fontWeight: 700,
                color:
                  tone === 'error'
                    ? COLORS.error
                    : tone === 'warn'
                      ? COLORS.warn
                      : COLORS.brand,
                fontVariantNumeric: 'tabular-nums',
                whiteSpace: 'nowrap',
              }}
            >
              {percentText}
            </span>
          )}
          {rightSlot}
        </div>
      </div>

      {/* Track + fill + optional dashed threshold */}
      <div style={{ position: 'relative', paddingTop: thresholdLabel ? thresholdSize + 16 : 0 }}>
        {thresholdRatio !== undefined && thresholdLabel && (
          <div
            style={{
              position: 'absolute',
              left: `${(thresholdRatio * 100).toFixed(2)}%`,
              top: 0,
              transform: 'translateX(-50%)',
              fontFamily: FONTS.mono,
              fontSize: thresholdSize,
              fontWeight: 700,
              color: tone === 'error' ? COLORS.error : COLORS.sage,
              whiteSpace: 'nowrap',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {thresholdLabel}
          </div>
        )}

        <div
          style={{
            position: 'relative',
            width: '100%',
            height,
            borderRadius: 999,
            backgroundColor: COLORS.surfaceAlt,
            border: `2px solid ${tone === 'error' ? COLORS.errorBorder : COLORS.borderStrong}`,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${(clamped * 100).toFixed(2)}%`,
              height: '100%',
              borderRadius: 999,
              backgroundColor: fillColor,
            }}
          />
        </div>

        {thresholdRatio !== undefined && (
          <div
            style={{
              position: 'absolute',
              left: `${(thresholdRatio * 100).toFixed(2)}%`,
              top: thresholdLabel ? thresholdSize + 10 : -6,
              bottom: -8,
              width: 0,
              borderLeft: `3px dashed ${tone === 'error' ? COLORS.error : COLORS.sage}`,
              pointerEvents: 'none',
            }}
          />
        )}
      </div>
    </div>
  );
};
