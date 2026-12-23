import React from 'react';
import { COLORS, FONTS } from '../../theme';

export type ChipTone = 'neutral' | 'brand' | 'error' | 'warn' | 'sage' | 'doc';

const TONE_STYLES: Record<
  ChipTone,
  { bg: string; border: string; text: string; dot?: string }
> = {
  neutral: {
    bg: COLORS.surfaceAlt,
    border: COLORS.border,
    text: COLORS.textSecondary,
    dot: COLORS.textSecondary,
  },
  brand: {
    bg: '#112E24',
    border: COLORS.brand,
    text: COLORS.brand,
    dot: COLORS.brand,
  },
  error: {
    bg: COLORS.errorSurface,
    border: COLORS.error,
    text: COLORS.error,
    dot: COLORS.error,
  },
  warn: {
    bg: COLORS.warnSurface,
    border: COLORS.warn,
    text: COLORS.warn,
    dot: COLORS.warn,
  },
  sage: {
    bg: COLORS.surface,
    border: COLORS.borderStrong,
    text: COLORS.sage,
    dot: COLORS.brand,
  },
  doc: {
    bg: COLORS.surface,
    border: COLORS.borderStrong,
    text: COLORS.textPrimary,
  },
};

export interface ChipProps {
  label: string;
  tone?: ChipTone;
  size?: 'sm' | 'md' | 'lg';
  showDot?: boolean;
  icon?: React.ReactNode;
  style?: React.CSSProperties;
}

export const Chip: React.FC<ChipProps> = ({
  label,
  tone = 'neutral',
  size = 'md',
  showDot = false,
  icon,
  style,
}) => {
  const palette = TONE_STYLES[tone];
  const pad =
    size === 'sm' ? '10px 18px' : size === 'lg' ? '16px 32px' : '13px 24px';
  const fontSize = size === 'sm' ? 20 : size === 'lg' ? 30 : 24;
  const radius = size === 'lg' ? 18 : size === 'md' ? 14 : 12;

  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        padding: pad,
        borderRadius: radius,
        backgroundColor: palette.bg,
        border: `2px solid ${palette.border}`,
        color: palette.text,
        fontFamily: FONTS.mono,
        fontSize,
        fontWeight: 600,
        letterSpacing: '0.02em',
        fontVariantNumeric: 'tabular-nums',
        whiteSpace: 'nowrap',
        lineHeight: 1,
        ...style,
      }}
    >
      {showDot && palette.dot && (
        <span
          style={{
            width: size === 'sm' ? 10 : size === 'lg' ? 12 : 11,
            height: size === 'sm' ? 10 : size === 'lg' ? 12 : 11,
            borderRadius: 99,
            backgroundColor: palette.dot,
            flexShrink: 0,
          }}
        />
      )}
      {icon}
      <span>{label}</span>
    </div>
  );
};
