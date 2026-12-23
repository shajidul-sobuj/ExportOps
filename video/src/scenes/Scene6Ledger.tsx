import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { beat } from '../beats';
import { SceneStage } from '../components/BrandMark';
import { COLORS, EASE_OUT, entrance, FONTS } from '../theme';

interface LedgerRowSpec {
  code: string;
  label: string;
  reference: string;
  usedTarget: number;
  total: number;
  unitPrefix?: string;
  unitSuffix?: string;
  decimals: number;
  pctTarget: number;
  barColor: string;
  cardBeat: number;
  fillStartBeat: number;
  fillEndBeat: number;
}

const LEDGER_ROWS: LedgerRowSpec[] = [
  {
    code: 'LC',
    label: 'Letter of Credit Balance',
    reference: 'LC-2026-88412',
    usedTarget: 130000,
    total: 136500,
    unitPrefix: 'USD ',
    decimals: 2,
    pctTarget: 95,
    barColor: COLORS.brand,
    cardBeat: 2,
    fillStartBeat: 3,
    fillEndBeat: 6,
  },
  {
    code: 'UD',
    label: 'Utilization Declaration (BGMEA)',
    reference: 'UD-BGMEA-4419',
    usedTarget: 19200,
    total: 30000,
    unitSuffix: ' PCS',
    decimals: 0,
    pctTarget: 64,
    barColor: COLORS.brand,
    cardBeat: 5,
    fillStartBeat: 6,
    fillEndBeat: 9,
  },
  {
    code: 'BOND',
    label: 'Customs Bond Entitlement',
    reference: 'BOND-DHK-092',
    usedTarget: 42.0,
    total: 100.0,
    unitSuffix: ' MT',
    decimals: 1,
    pctTarget: 42,
    barColor: COLORS.sage,
    cardBeat: 8,
    fillStartBeat: 9,
    fillEndBeat: 12,
  },
];

function formatNumber(val: number, decimals: number): string {
  return val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export const Scene6Ledger: React.FC = () => {
  const frame = useCurrentFrame();

  const headerAnim = entrance(frame, beat(1), 12, 18);
  const syncedAnim = entrance(frame, beat(13), 12, 12);

  return (
    <SceneStage eyebrow="Control Tower · Live Facility Ledger" barTag="LC · UD · BOND">
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: 32,
        }}
      >
        {/* Headline */}
        <div
          style={{
            opacity: headerAnim.opacity,
            transform: headerAnim.transform,
            display: 'flex',
            alignItems: 'baseline',
            flexWrap: 'wrap',
            gap: 16,
          }}
        >
          <span
            style={{
              fontFamily: FONTS.display,
              fontSize: 54,
              fontWeight: 700,
              letterSpacing: '-0.025em',
              color: COLORS.textPrimary,
            }}
          >
            LC, UD and bond balances
          </span>
          <span
            style={{
              fontFamily: FONTS.serif,
              fontStyle: 'italic',
              fontSize: 62,
              color: COLORS.brand,
            }}
          >
            update themselves.
          </span>
        </div>

        {/* Three Ledger Balance Rows */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 24,
          }}
        >
          {LEDGER_ROWS.map((row) => {
            const card = entrance(frame, beat(row.cardBeat), 12, 22);
            const fillProgress = interpolate(
              frame,
              [beat(row.fillStartBeat), beat(row.fillEndBeat)],
              [0, 1],
              {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
                easing: EASE_OUT,
              },
            );

            const pct = fillProgress * row.pctTarget;
            const usedNow = fillProgress * row.usedTarget;
            const remainingNow = row.total - usedNow;

            const usedStr = `${row.unitPrefix ?? ''}${formatNumber(usedNow, row.decimals)}${row.unitSuffix ?? ''}`;
            const totalStr = `${row.unitPrefix ?? ''}${formatNumber(row.total, row.decimals)}${row.unitSuffix ?? ''}`;
            const remStr = `${row.unitPrefix ?? ''}${formatNumber(remainingNow, row.decimals)}${row.unitSuffix ?? ''}`;

            return (
              <div
                key={row.code}
                style={{
                  opacity: card.opacity,
                  transform: card.transform,
                  backgroundColor: COLORS.surface,
                  border: `1.5px solid ${COLORS.borderStrong}`,
                  borderRadius: 18,
                  padding: '28px 34px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 18,
                }}
              >
                {/* Row header */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                    <span
                      style={{
                        fontFamily: FONTS.mono,
                        fontSize: 17,
                        fontWeight: 700,
                        color: COLORS.canvas,
                        backgroundColor: row.barColor,
                        padding: '6px 14px',
                        borderRadius: 8,
                        minWidth: 74,
                        textAlign: 'center',
                      }}
                    >
                      {row.code}
                    </span>

                    <div>
                      <div
                        style={{
                          fontFamily: FONTS.display,
                          fontSize: 28,
                          fontWeight: 700,
                          color: COLORS.textPrimary,
                          lineHeight: 1.15,
                        }}
                      >
                        {row.label}
                      </div>
                      <div
                        style={{
                          fontFamily: FONTS.mono,
                          fontSize: 14,
                          color: COLORS.textSecondary,
                          marginTop: 4,
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {row.reference}
                      </div>
                    </div>
                  </div>

                  {/* Tabular mono values */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'baseline',
                      gap: 24,
                      fontFamily: FONTS.mono,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 12, color: COLORS.textSecondary, letterSpacing: '0.08em' }}>
                        UTILISED / LIMIT
                      </div>
                      <div style={{ fontSize: 22, fontWeight: 700, color: COLORS.textPrimary, marginTop: 4 }}>
                        {usedStr}{' '}
                        <span style={{ color: COLORS.textSecondary, fontWeight: 500 }}>
                          / {totalStr}
                        </span>
                      </div>
                    </div>

                    <div
                      style={{
                        minWidth: 92,
                        textAlign: 'right',
                        fontSize: 32,
                        fontWeight: 700,
                        color: row.barColor,
                      }}
                    >
                      {Math.round(pct)}%
                    </div>
                  </div>
                </div>

                {/* Progress bar */}
                <div
                  style={{
                    width: '100%',
                    height: 16,
                    borderRadius: 99,
                    backgroundColor: COLORS.canvas,
                    border: `1px solid ${COLORS.border}`,
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${pct.toFixed(2)}%`,
                      height: '100%',
                      backgroundColor: row.barColor,
                      borderRadius: 99,
                    }}
                  />
                </div>

                {/* Footer remaining balance */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontFamily: FONTS.mono,
                    fontSize: 15,
                    color: COLORS.textSecondary,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  <span>REMAINING HEADROOM: {remStr}</span>
                  <span
                    style={{
                      opacity: syncedAnim.opacity,
                      color: COLORS.brand,
                      fontWeight: 700,
                    }}
                  >
                    ● AUTO-UPDATED ON CONFIRM
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </SceneStage>
  );
};
