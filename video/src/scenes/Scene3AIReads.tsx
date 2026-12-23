import React from 'react';
import { useCurrentFrame } from 'remotion';
import { beat } from '../beats';
import { SceneStage } from '../components/BrandMark';
import { COLORS, entrance, FONTS } from '../theme';

interface HighlightField {
  id: string;
  label: string;
  value: string;
  beatNum: number;
  isBengali?: boolean;
  isWarn?: boolean;
  sourceDoc: string;
}

const FIELDS: HighlightField[] = [
  {
    id: 'seller',
    label: 'Seller',
    value: 'স্যাম্পল গার্মেন্টস লিমিটেড',
    beatNum: 2,
    isBengali: true,
    sourceDoc: 'CI · LINE 01',
  },
  {
    id: 'amount',
    label: 'Invoice amount',
    value: 'USD 52,000.00',
    beatNum: 3,
    sourceDoc: 'CI · TOTAL FOB',
  },
  {
    id: 'qty',
    label: 'Quantity',
    value: '6,000 PCS',
    beatNum: 4,
    sourceDoc: 'CI · LINE 04',
  },
  {
    id: 'plQty',
    label: 'Packing List qty',
    value: '5,940 PCS',
    beatNum: 5,
    isWarn: true,
    sourceDoc: 'PL · GRAND TOTAL',
  },
];

export const Scene3AIReads: React.FC = () => {
  const frame = useCurrentFrame();

  const cardAnim = entrance(frame, beat(1), 11, 20);
  const labelAnim = entrance(frame, beat(1), 12, 16);
  const draftStripAnim = entrance(frame, beat(7), 12, 16);

  return (
    <SceneStage eyebrow="AI Extraction · OCR + Structured Review" barTag="DRAFT MODE · HUMAN IN THE LOOP">
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: 28,
        }}
      >
        {/* Top headline label */}
        <div
          style={{
            opacity: labelAnim.opacity,
            transform: labelAnim.transform,
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 16,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 14, flexWrap: 'wrap' }}>
            <span
              style={{
                fontFamily: FONTS.display,
                fontSize: 46,
                fontWeight: 700,
                letterSpacing: '-0.025em',
                color: COLORS.textPrimary,
              }}
            >
              English +{' '}
              <span
                style={{
                  fontFamily: FONTS.bengali,
                  fontWeight: 700,
                  color: COLORS.brand,
                }}
              >
                বাংলা
              </span>
              , read line by line.
            </span>
            <span
              style={{
                fontFamily: FONTS.serif,
                fontStyle: 'italic',
                fontSize: 52,
                color: COLORS.brand,
              }}
            >
              Drafts until you confirm.
            </span>
          </div>
        </div>

        {/* Two-column workspace: Invoice card on left, structured draft extraction on right */}
        <div
          style={{
            flex: 1,
            display: 'grid',
            gridTemplateColumns: '1.15fr 0.85fr',
            gap: 28,
            opacity: cardAnim.opacity,
            transform: cardAnim.transform,
          }}
        >
          {/* Left: Commercial Invoice Document Card */}
          <div
            style={{
              backgroundColor: COLORS.surface,
              border: `1.5px solid ${COLORS.borderStrong}`,
              borderRadius: 18,
              padding: '32px 34px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            {/* Invoice header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                paddingBottom: 22,
                borderBottom: `1px solid ${COLORS.border}`,
              }}
            >
              <div>
                <div
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 13,
                    letterSpacing: '0.1em',
                    color: COLORS.sage,
                    marginBottom: 6,
                  }}
                >
                  COMMERCIAL INVOICE · ORIGINAL SCAN
                </div>
                <div
                  style={{
                    fontFamily: FONTS.display,
                    fontSize: 28,
                    fontWeight: 700,
                    color: COLORS.textPrimary,
                  }}
                >
                  Shipment SHP-2026-0841
                </div>
              </div>

              <div
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: 14,
                  color: COLORS.textSecondary,
                  textAlign: 'right',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <div>INV NO: CI-2026-0841</div>
                <div style={{ marginTop: 4 }}>LC REF: LC-2026-88412</div>
              </div>
            </div>

            {/* Highlighted invoice lines */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 22 }}>
              {FIELDS.map((field) => {
                const active = frame >= beat(field.beatNum);
                const highlightAnim = entrance(frame, beat(field.beatNum), 10, 8);
                const accentColor = field.isWarn ? COLORS.warn : COLORS.brand;
                const activeBg = field.isWarn
                  ? COLORS.warnSurface
                  : 'rgba(65, 183, 132, 0.12)';
                const activeBorder = field.isWarn ? COLORS.warn : COLORS.brand;

                return (
                  <div
                    key={field.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '18px 22px',
                      borderRadius: 12,
                      backgroundColor: active ? activeBg : COLORS.surfaceAlt,
                      border: `1.5px solid ${active ? activeBorder : COLORS.border}`,
                      transform: active ? highlightAnim.transform : 'none',
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <span
                        style={{
                          fontFamily: FONTS.mono,
                          fontSize: 13,
                          letterSpacing: '0.08em',
                          textTransform: 'uppercase',
                          color: active ? accentColor : COLORS.textSecondary,
                        }}
                      >
                        {field.label}
                      </span>
                      <span
                        style={{
                          fontFamily: field.isBengali ? FONTS.bengali : FONTS.mono,
                          fontSize: field.isBengali ? 28 : 26,
                          fontWeight: 700,
                          color: COLORS.textPrimary,
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {field.value}
                      </span>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        opacity: active ? highlightAnim.opacity : 0.35,
                      }}
                    >
                      <span
                        style={{
                          fontFamily: FONTS.mono,
                          fontSize: 13,
                          color: active ? accentColor : COLORS.textSecondary,
                          padding: '5px 10px',
                          borderRadius: 6,
                          backgroundColor: COLORS.canvas,
                          border: `1px solid ${active ? activeBorder : COLORS.border}`,
                        }}
                      >
                        {field.sourceDoc}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Structured Draft Fields Panel */}
          <div
            style={{
              backgroundColor: COLORS.surfaceAlt,
              border: `1.5px solid ${COLORS.border}`,
              borderRadius: 18,
              padding: '32px 30px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingBottom: 20,
                  borderBottom: `1px solid ${COLORS.border}`,
                  marginBottom: 22,
                }}
              >
                <span
                  style={{
                    fontFamily: FONTS.display,
                    fontSize: 24,
                    fontWeight: 700,
                    color: COLORS.textPrimary,
                  }}
                >
                  Extracted Draft
                </span>
                <span
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 13,
                    fontWeight: 700,
                    color: COLORS.warn,
                    backgroundColor: COLORS.warnSurface,
                    border: `1px solid ${COLORS.warnBorder}`,
                    padding: '6px 12px',
                    borderRadius: 99,
                    letterSpacing: '0.06em',
                  }}
                >
                  DRAFT · UNCONFIRMED
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {FIELDS.map((field) => {
                  const rowAnim = entrance(frame, beat(field.beatNum), 10, 14);
                  return (
                    <div
                      key={field.id}
                      style={{
                        opacity: rowAnim.opacity,
                        transform: rowAnim.transform,
                        padding: '14px 18px',
                        borderRadius: 10,
                        backgroundColor: COLORS.surface,
                        border: `1px solid ${field.isWarn ? COLORS.warnBorder : COLORS.border}`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                        }}
                      >
                        <span
                          style={{
                            fontFamily: FONTS.mono,
                            fontSize: 13,
                            color: COLORS.textSecondary,
                          }}
                        >
                          {field.label}
                        </span>
                        <span
                          style={{
                            fontFamily: FONTS.mono,
                            fontSize: 12,
                            color: field.isWarn ? COLORS.warn : COLORS.brand,
                          }}
                        >
                          {field.isWarn ? 'CROSS-DOC CHECK' : 'PARSED'}
                        </span>
                      </div>
                      <div
                        style={{
                          fontFamily: field.isBengali ? FONTS.bengali : FONTS.mono,
                          fontSize: field.isBengali ? 23 : 22,
                          fontWeight: 600,
                          color: COLORS.textPrimary,
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {field.value}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Confirmation gate bar */}
            <div
              style={{
                opacity: draftStripAnim.opacity,
                transform: draftStripAnim.transform,
                marginTop: 20,
                padding: '16px 20px',
                borderRadius: 12,
                backgroundColor: COLORS.surface,
                border: `1px solid ${COLORS.borderStrong}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <span
                style={{
                  fontFamily: FONTS.sans,
                  fontSize: 16,
                  fontWeight: 500,
                  color: COLORS.textSecondary,
                }}
              >
                Review fields before running rules
              </span>
              <span
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: 14,
                  fontWeight: 700,
                  color: COLORS.canvas,
                  backgroundColor: COLORS.brand,
                  padding: '8px 16px',
                  borderRadius: 8,
                }}
              >
                Confirm Draft →
              </span>
            </div>
          </div>
        </div>
      </div>
    </SceneStage>
  );
};
