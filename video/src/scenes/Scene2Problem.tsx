import React from 'react';
import { useCurrentFrame } from 'remotion';
import { beat } from '../beats';
import { SceneStage } from '../components/BrandMark';
import { COLORS, entrance, FONTS } from '../theme';

interface DocCardSpec {
  code: string;
  title: string;
  meta: string;
  refNo: string;
  valueLine: string;
  beatNum: number;
  flagged?: boolean;
}

const DOC_CARDS: DocCardSpec[] = [
  {
    code: 'CI',
    title: 'Commercial Invoice',
    meta: 'FOB · USD',
    refNo: 'CI-2026-0841',
    valueLine: '6,000 PCS · USD 52,000.00',
    beatNum: 1,
  },
  {
    code: 'PL',
    title: 'Packing List',
    meta: 'CTNS · QTY',
    refNo: 'PL-2026-0841',
    valueLine: '120 CTNS · 5,940 PCS',
    beatNum: 2,
    flagged: true,
  },
  {
    code: 'LC',
    title: 'Letter of Credit',
    meta: 'UCP 600',
    refNo: 'LC-2026-88412',
    valueLine: 'MAX +5% TOLERANCE',
    beatNum: 3,
  },
  {
    code: 'B/L',
    title: 'Bill of Lading',
    meta: 'CTG → RTM',
    refNo: 'BL-MSC-77210',
    valueLine: 'ON BOARD · CLEAN',
    beatNum: 4,
  },
  {
    code: 'UD',
    title: 'UD',
    meta: 'BGMEA',
    refNo: 'UD-BGMEA-4419',
    valueLine: 'UTILIZATION DECL.',
    beatNum: 5,
  },
];

export const Scene2Problem: React.FC = () => {
  const frame = useCurrentFrame();

  const line1 = entrance(frame, beat(6), 11, 18);
  const line2 = entrance(frame, beat(8), 11, 18);
  const line3 = entrance(frame, beat(10), 12, 18);

  // Subtle discrepancy callout on Packing List card right when "One bank discrepancy." hits
  const flagActive = frame >= beat(8);

  return (
    <SceneStage eyebrow="Pre-Shipment Document Stack" barTag="5 DOCUMENTS · 1 SHIPMENT">
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          paddingTop: 20,
          paddingBottom: 12,
        }}
      >
        {/* Five document cards dropping in one per beat (beats 1-5) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(5, 1fr)',
            gap: 22,
          }}
        >
          {DOC_CARDS.map((doc) => {
            const anim = entrance(frame, beat(doc.beatNum), 11, -28);
            const isFlagged = Boolean(doc.flagged && flagActive);

            return (
              <div
                key={doc.code}
                style={{
                  opacity: anim.opacity,
                  transform: anim.transform,
                  backgroundColor: isFlagged ? COLORS.errorSurface : COLORS.surface,
                  border: `1.5px solid ${isFlagged ? COLORS.error : COLORS.borderStrong}`,
                  borderRadius: 16,
                  padding: '26px 22px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  minHeight: 370,
                }}
              >
                <div>
                  {/* Top code pill + meta */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: 26,
                    }}
                  >
                    <span
                      style={{
                        fontFamily: FONTS.mono,
                        fontSize: 16,
                        fontWeight: 700,
                        color: isFlagged ? COLORS.error : COLORS.brand,
                        backgroundColor: isFlagged
                          ? 'rgba(248, 113, 113, 0.14)'
                          : 'rgba(65, 183, 132, 0.14)',
                        border: `1px solid ${isFlagged ? COLORS.errorBorder : COLORS.borderStrong}`,
                        padding: '5px 12px',
                        borderRadius: 8,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {doc.code}
                    </span>

                    <span
                      style={{
                        fontFamily: FONTS.mono,
                        fontSize: 13,
                        color: COLORS.textSecondary,
                        letterSpacing: '0.04em',
                      }}
                    >
                      {doc.meta}
                    </span>
                  </div>

                  {/* Document Title */}
                  <div
                    style={{
                      fontFamily: FONTS.display,
                      fontSize: 28,
                      fontWeight: 700,
                      lineHeight: 1.18,
                      letterSpacing: '-0.02em',
                      color: COLORS.textPrimary,
                      marginBottom: 10,
                    }}
                  >
                    {doc.title}
                  </div>

                  <div
                    style={{
                      fontFamily: FONTS.mono,
                      fontSize: 14,
                      color: COLORS.textSecondary,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {doc.refNo}
                  </div>
                </div>

                {/* Stylized document rows */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div
                    style={{
                      height: 8,
                      width: '82%',
                      borderRadius: 4,
                      backgroundColor: COLORS.border,
                    }}
                  />
                  <div
                    style={{
                      height: 8,
                      width: '64%',
                      borderRadius: 4,
                      backgroundColor: COLORS.border,
                    }}
                  />
                  <div
                    style={{
                      marginTop: 8,
                      padding: '10px 12px',
                      borderRadius: 8,
                      backgroundColor: isFlagged
                        ? 'rgba(248, 113, 113, 0.15)'
                        : COLORS.surfaceAlt,
                      border: `1px solid ${isFlagged ? COLORS.error : COLORS.border}`,
                      fontFamily: FONTS.mono,
                      fontSize: 14,
                      fontWeight: 600,
                      color: isFlagged ? COLORS.error : COLORS.sage,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {doc.valueLine}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Caption */}
        <div
          style={{
            marginTop: 48,
            paddingTop: 32,
            borderTop: `1px solid ${COLORS.border}`,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'baseline',
              gap: 18,
            }}
          >
            <span
              style={{
                opacity: line1.opacity,
                transform: line1.transform,
                display: 'inline-block',
                fontFamily: FONTS.display,
                fontSize: 54,
                fontWeight: 700,
                letterSpacing: '-0.025em',
                color: COLORS.textPrimary,
              }}
            >
              One wrong figure.
            </span>

            <span
              style={{
                opacity: line2.opacity,
                transform: line2.transform,
                display: 'inline-block',
                fontFamily: FONTS.display,
                fontSize: 54,
                fontWeight: 700,
                letterSpacing: '-0.025em',
                color: COLORS.error,
              }}
            >
              One bank discrepancy.
            </span>
          </div>

          <div
            style={{
              opacity: line3.opacity,
              transform: line3.transform,
              fontFamily: FONTS.serif,
              fontStyle: 'italic',
              fontSize: 64,
              lineHeight: 1.08,
              color: COLORS.brand,
            }}
          >
            Weeks of delayed payment.
          </div>
        </div>
      </div>
    </SceneStage>
  );
};
