import React from 'react';
import { COLORS, FONTS } from '../../theme';

export interface DocFieldRow {
  id: string;
  label: string;
  value: string;
  isBengali?: boolean;
  isMono?: boolean;
  highlight?: 'none' | 'brand' | 'error' | 'warn';
  highlightProgress?: number;
  badge?: string;
}

export interface DocCardProps {
  code: string;
  title: string;
  subtitle?: string;
  statusTag?: string;
  statusTone?: 'neutral' | 'brand' | 'error';
  fields: DocFieldRow[];
  width?: number;
  size?: 'md' | 'lg';
  blurPx?: number;
  style?: React.CSSProperties;
}

export const DocCard: React.FC<DocCardProps> = ({
  code,
  title,
  subtitle,
  statusTag,
  statusTone = 'neutral',
  fields,
  width = 740,
  size = 'md',
  blurPx = 0,
  style,
}) => {
  const isLg = size === 'lg';
  const statusColors =
    statusTone === 'error'
      ? { bg: COLORS.errorSurface, border: COLORS.errorBorder, text: COLORS.error }
      : statusTone === 'brand'
        ? { bg: '#112E24', border: COLORS.borderStrong, text: COLORS.brand }
        : { bg: COLORS.surfaceAlt, border: COLORS.border, text: COLORS.textSecondary };

  return (
    <div
      style={{
        width,
        backgroundColor: COLORS.surface,
        border: `${isLg ? 2.5 : 2}px solid ${COLORS.borderStrong}`,
        borderRadius: isLg ? 28 : 24,
        overflow: 'hidden',
        boxShadow: '0 28px 72px rgba(0, 0, 0, 0.45)',
        filter: blurPx > 0.1 ? `blur(${blurPx.toFixed(2)}px)` : undefined,
        boxSizing: 'border-box',
        ...style,
      }}
    >
      {/* Header bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: isLg ? '28px 38px' : '22px 28px',
          backgroundColor: COLORS.surfaceAlt,
          borderBottom: `2px solid ${COLORS.border}`,
          gap: 20,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: isLg ? 20 : 16, minWidth: 0 }}>
          <div
            style={{
              padding: isLg ? '10px 20px' : '8px 15px',
              borderRadius: isLg ? 14 : 12,
              backgroundColor: COLORS.brandDeep,
              border: `2px solid ${COLORS.borderStrong}`,
              color: COLORS.sage,
              fontFamily: FONTS.mono,
              fontSize: isLg ? 26 : 24,
              fontWeight: 700,
              letterSpacing: '0.06em',
              flexShrink: 0,
            }}
          >
            {code}
          </div>
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontFamily: FONTS.display,
                fontSize: isLg ? 42 : 34,
                fontWeight: 700,
                color: COLORS.textPrimary,
                letterSpacing: '-0.02em',
                lineHeight: 1.12,
                whiteSpace: 'nowrap',
              }}
            >
              {title}
            </div>
            {subtitle && (
              <div
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: isLg ? 21 : 19,
                  color: COLORS.textSecondary,
                  marginTop: 5,
                  fontVariantNumeric: 'tabular-nums',
                  whiteSpace: 'nowrap',
                }}
              >
                {subtitle}
              </div>
            )}
          </div>
        </div>

        {statusTag && (
          <div
            style={{
              padding: isLg ? '10px 20px' : '8px 16px',
              borderRadius: isLg ? 12 : 10,
              backgroundColor: statusColors.bg,
              border: `2px solid ${statusColors.border}`,
              color: statusColors.text,
              fontFamily: FONTS.mono,
              fontSize: isLg ? 20 : 19,
              fontWeight: 700,
              letterSpacing: '0.04em',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            {statusTag}
          </div>
        )}
      </div>

      {/* Field rows */}
      <div
        style={{
          padding: isLg ? '26px 34px 30px' : '20px 26px 24px',
          display: 'flex',
          flexDirection: 'column',
          gap: isLg ? 18 : 14,
        }}
      >
        {fields.map((field) => {
          const hp = field.highlightProgress ?? (field.highlight && field.highlight !== 'none' ? 1 : 0);
          const isBrand = field.highlight === 'brand';
          const isError = field.highlight === 'error';
          const isWarn = field.highlight === 'warn';

          const rowBg = isError
            ? `rgba(248, 113, 113, ${(0.14 * hp).toFixed(3)})`
            : isBrand
              ? `rgba(65, 183, 132, ${(0.13 * hp).toFixed(3)})`
              : isWarn
                ? `rgba(251, 191, 36, ${(0.12 * hp).toFixed(3)})`
                : COLORS.surfaceAlt;

          const borderColor = isError && hp > 0.1
            ? COLORS.error
            : isBrand && hp > 0.1
              ? COLORS.brand
              : isWarn && hp > 0.1
                ? COLORS.warn
                : COLORS.border;

          const valueColor = isError && hp > 0.2
            ? COLORS.error
            : COLORS.textPrimary;

          return (
            <div
              key={field.id}
              style={{
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: isLg ? '24px 28px' : '19px 22px',
                borderRadius: isLg ? 18 : 16,
                backgroundColor: rowBg,
                border: `2px solid ${borderColor}`,
                gap: 18,
              }}
            >
              {/* Left accent bar when highlighted */}
              {hp > 0.05 && field.highlight && field.highlight !== 'none' && (
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 10,
                    bottom: 10,
                    width: isLg ? 6 : 5,
                    borderRadius: 4,
                    backgroundColor: isError
                      ? COLORS.error
                      : isWarn
                        ? COLORS.warn
                        : COLORS.brand,
                    opacity: hp,
                  }}
                />
              )}

              <div
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: isLg ? 22 : 20,
                  fontWeight: 600,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  color: COLORS.textSecondary,
                  flexShrink: 0,
                }}
              >
                {field.label}
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 16,
                  minWidth: 0,
                }}
              >
                <div
                  style={{
                    fontFamily: field.isBengali
                      ? FONTS.bengali
                      : field.isMono
                        ? FONTS.mono
                        : FONTS.sans,
                    fontSize: isLg
                      ? field.isBengali
                        ? 40
                        : 44
                      : field.isBengali
                        ? 30
                        : field.isMono
                          ? 34
                          : 30,
                    fontWeight: field.isBengali ? 600 : 700,
                    color: valueColor,
                    fontVariantNumeric: 'tabular-nums',
                    letterSpacing: field.isBengali ? '0em' : '-0.01em',
                    lineHeight: 1.2,
                    textAlign: 'right',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {field.value}
                </div>

                {field.badge && (
                  <span
                    style={{
                      padding: isLg ? '7px 14px' : '6px 12px',
                      borderRadius: 10,
                      backgroundColor: isError ? COLORS.errorSurface : '#112E24',
                      border: `1.5px solid ${isError ? COLORS.error : COLORS.brand}`,
                      color: isError ? COLORS.error : COLORS.brand,
                      fontFamily: FONTS.mono,
                      fontSize: 20,
                      fontWeight: 700,
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                    }}
                  >
                    {field.badge}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
