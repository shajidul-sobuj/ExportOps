import React from 'react';
import { COLORS, FONTS } from '../theme';

interface BrandTileProps {
  size?: number;
}

export const BrandTile: React.FC<BrandTileProps> = ({ size = 96 }) => {
  const iconSize = Math.round(size * 0.56);
  const radius = Math.round(size * 0.22);

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: COLORS.brand,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M6.5 12.5L10.25 16.25L17.5 8.75"
          stroke="#0B1612"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};

interface SceneStageProps {
  children: React.ReactNode;
  eyebrow?: string;
  barTag?: string;
}

export const SceneStage: React.FC<SceneStageProps> = ({ children, eyebrow, barTag }) => {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        backgroundColor: COLORS.canvas,
        color: COLORS.textPrimary,
        fontFamily: FONTS.sans,
        position: 'relative',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        padding: '76px 104px',
        boxSizing: 'border-box',
      }}
    >
      {/* Subtle architectural hairline frame lines (flat institutional, no glow/blur) */}
      <div
        style={{
          position: 'absolute',
          inset: 36,
          border: `1px solid ${COLORS.border}`,
          borderRadius: 20,
          pointerEvents: 'none',
        }}
      />

      {(eyebrow || barTag) && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 32,
            position: 'relative',
            zIndex: 2,
          }}
        >
          {eyebrow ? (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 10,
                padding: '8px 16px',
                borderRadius: 8,
                backgroundColor: COLORS.surfaceAlt,
                border: `1px solid ${COLORS.border}`,
                fontFamily: FONTS.mono,
                fontSize: 15,
                fontWeight: 600,
                letterSpacing: '0.08em',
                color: COLORS.sage,
                textTransform: 'uppercase',
              }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 99,
                  backgroundColor: COLORS.brand,
                  display: 'inline-block',
                }}
              />
              <span>{eyebrow}</span>
            </div>
          ) : (
            <div />
          )}

          {barTag && (
            <div
              style={{
                fontFamily: FONTS.mono,
                fontSize: 15,
                color: COLORS.textSecondary,
                letterSpacing: '0.06em',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {barTag}
            </div>
          )}
        </div>
      )}

      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
          zIndex: 2,
        }}
      >
        {children}
      </div>
    </div>
  );
};
