import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { COLORS, EASE_OUT, FONTS } from '../../theme';
import { Chip, Cursor, DocCard, easeOutProgress, LetterMorph } from '../kit';
import { b } from '../timeline';

const DOC_FILENAME = 'CI-2026-0412.pdf';
const SELLER_BN = 'স্যাম্পল গার্মেন্টস লিমিটেড';
const INVOICE_AMT = 'USD 52,000.00';
const INVOICE_QTY = '6,000 PCS';
const KICKER = 'AI reads · drafts until you confirm';

export const S3Reads: React.FC = () => {
  const frame = useCurrentFrame();

  // Continuous transition from S2 brand-green frame into dark canvas (f0 -> f14)
  const bgReveal = easeOutProgress(frame, 0, 14);

  // Floating upload bar entrance (f4 -> f20)
  const barEnter = easeOutProgress(frame, 4, 14);
  const fileDropped = frame >= b(1.5);
  const extractClicked = frame >= b(2.0);

  // Beat 2.0 -> 3.0: Upload bar glides upward into compact header strip while DocCard opens
  const openCardP = easeOutProgress(frame, b(2.0), b(0.95));
  const barY = interpolate(openCardP, [0, 1], [446, 58]);
  const barScale = interpolate(openCardP, [0, 1], [1, 0.84]);

  // Document card open (f66 -> f94)
  const cardP = easeOutProgress(frame, b(2.15), b(0.85));

  // Field highlights one per beat: Beat 4, Beat 5, Beat 6
  const hlSeller = easeOutProgress(frame, b(4.0), 14);
  const hlInvoice = easeOutProgress(frame, b(5.0), 14);
  const hlQty = easeOutProgress(frame, b(6.0), 14);

  // Kicker fades in cleanly once the card & script morph land so it anchors the extraction beats
  const kickerP = easeOutProgress(frame, b(3.4), 16);

  // Cursor path: drags file onto bar (f12 -> f45), moves to Extract button and clicks (f45 -> f60), exits softly
  const cursorOpacity = interpolate(frame, [10, 18, b(2.2), b(2.7)], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const isHoverBar = frame >= b(1.25) && frame < b(2.05);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.canvas,
        overflow: 'hidden',
      }}
    >
      {/* Continuous wipe-down from S2 brand green frame */}
      {bgReveal < 0.99 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: COLORS.brand,
            opacity: 1 - bgReveal,
            transform: `scale(${interpolate(bgReveal, [0, 1], [1, 0.48]).toFixed(3)})`,
            borderRadius: interpolate(bgReveal, [0, 1], [0, 48]),
            pointerEvents: 'none',
            zIndex: 30,
          }}
        />
      )}

      {/* Subtle frame border */}
      <div
        style={{
          position: 'absolute',
          inset: 36,
          border: `2px solid ${COLORS.border}`,
          borderRadius: 28,
          pointerEvents: 'none',
        }}
      />

      {/* Floating upload bar (prompt-bar style, ~2x larger, centered at 72% width) */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: barY,
          width: 1380,
          transformOrigin: 'top center',
          transform: `translateX(-50%) scale(${(barScale * interpolate(barEnter, [0, 1], [0.92, 1])).toFixed(3)})`,
          opacity: barEnter,
          backgroundColor: COLORS.surface,
          border: `3px solid ${isHoverBar || extractClicked ? COLORS.brand : COLORS.borderStrong}`,
          borderRadius: 28,
          padding: '24px 28px 24px 34px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 24,
          boxShadow: '0 28px 72px rgba(0, 0, 0, 0.48)',
          boxSizing: 'border-box',
          zIndex: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 22, minWidth: 0 }}>
          {/* Upload icon */}
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: 18,
              backgroundColor: COLORS.surfaceAlt,
              border: `2px solid ${COLORS.borderStrong}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <svg width={36} height={36} viewBox="0 0 24 24" fill="none">
              <path
                d="M12 16V4M12 4L7.5 8.5M12 4L16.5 8.5M4 17.5V19C4 19.83 4.67 20.5 5.5 20.5H18.5C19.33 20.5 20 19.83 20 19V17.5"
                stroke={COLORS.brand}
                strokeWidth={2.2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          {fileDropped ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
              <Chip label={DOC_FILENAME} tone="brand" size="lg" showDot />
              <span
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: 24,
                  fontWeight: 600,
                  color: COLORS.textSecondary,
                  whiteSpace: 'nowrap',
                }}
              >
                {extractClicked ? 'Extracting fields…' : 'Ready to extract'}
              </span>
            </div>
          ) : (
            <div
              style={{
                fontFamily: FONTS.sans,
                fontSize: 32,
                color: COLORS.textSecondary,
                letterSpacing: '-0.01em',
                whiteSpace: 'nowrap',
              }}
            >
              Drop Commercial Invoice, Packing List, or LC…
            </div>
          )}
        </div>

        <div
          style={{
            padding: '20px 42px',
            borderRadius: 18,
            backgroundColor: COLORS.brand,
            color: COLORS.canvas,
            fontFamily: FONTS.display,
            fontSize: 30,
            fontWeight: 800,
            letterSpacing: '-0.01em',
            flexShrink: 0,
            transform:
              frame >= b(2.0) && frame < b(2.15) ? 'scale(0.94)' : 'scale(1)',
          }}
        >
          {extractClicked ? 'Reading' : 'Extract'}
        </div>
      </div>

      {/* Opened Document Card + Language Morph Header (centered, 72% width) */}
      {cardP > 0.01 && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: 204,
            width: 1380,
            transform: `translateX(-50%) translateY(${((1 - cardP) * 36).toFixed(1)}px) scale(${interpolate(cardP, [0, 1], [0.94, 1]).toFixed(3)})`,
            opacity: cardP,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 20,
          }}
        >
          {/* Language detection bar: "English" letter-morphs into "বাংলা" */}
          <div
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '14px 28px',
              borderRadius: 20,
              backgroundColor: COLORS.surfaceAlt,
              border: `2px solid ${COLORS.border}`,
              boxSizing: 'border-box',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
              <span
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: 20,
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  color: COLORS.textSecondary,
                  textTransform: 'uppercase',
                }}
              >
                OCR + AI SCRIPT
              </span>
              <div
                style={{
                  padding: '4px 24px',
                  borderRadius: 14,
                  backgroundColor: COLORS.surface,
                  border: `2px solid ${frame >= b(3.3) ? COLORS.brand : COLORS.borderStrong}`,
                }}
              >
                <LetterMorph
                  fromText="English"
                  toText="বাংলা"
                  frame={frame}
                  startFrame={b(3.0)}
                  duration={b(0.9)}
                  fromFont={FONTS.display}
                  toFont={FONTS.bengali}
                  fromColor={COLORS.textPrimary}
                  toColor={COLORS.brand}
                  fontSize={38}
                />
              </div>
            </div>

            <Chip
              label={
                frame >= b(6.0)
                  ? '3 / 3 FIELDS DRAFTED'
                  : frame >= b(5.0)
                    ? '2 / 3 FIELDS DRAFTED'
                    : frame >= b(4.0)
                      ? '1 / 3 FIELDS DRAFTED'
                      : 'SCANNING DOCUMENT'
              }
              tone={frame >= b(4.0) ? 'brand' : 'neutral'}
              size="md"
              showDot
            />
          </div>

          {/* Commercial Invoice DocCard (~2x larger, centered) */}
          <DocCard
            width={1380}
            size="lg"
            code="CI"
            title="Commercial Invoice"
            subtitle="INV-2026-0412 · LC #BD-LC-2026-019"
            statusTag="DRAFT"
            statusTone="brand"
            fields={[
              {
                id: 'seller',
                label: 'Seller',
                value: SELLER_BN,
                isBengali: true,
                highlight: hlSeller > 0.05 ? 'brand' : 'none',
                highlightProgress: hlSeller,
                badge: hlSeller > 0.7 ? 'BN · DRAFT' : undefined,
              },
              {
                id: 'invoice',
                label: 'Invoice',
                value: INVOICE_AMT,
                isMono: true,
                highlight: hlInvoice > 0.05 ? 'brand' : 'none',
                highlightProgress: hlInvoice,
                badge: hlInvoice > 0.7 ? 'DRAFT' : undefined,
              },
              {
                id: 'qty',
                label: 'Qty',
                value: INVOICE_QTY,
                isMono: true,
                highlight: hlQty > 0.05 ? 'brand' : 'none',
                highlightProgress: hlQty,
                badge: hlQty > 0.7 ? 'DRAFT' : undefined,
              },
            ]}
          />
        </div>
      )}

      {/* Bottom kicker: "AI reads · drafts until you confirm" */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 56,
          display: 'flex',
          justifyContent: 'center',
          opacity: kickerP,
          transform: `translateY(${((1 - kickerP) * 16).toFixed(1)}px)`,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 16,
            padding: '16px 34px',
            borderRadius: 999,
            backgroundColor: COLORS.surfaceAlt,
            border: `2px solid ${COLORS.borderStrong}`,
            fontFamily: FONTS.mono,
            fontSize: 26,
            fontWeight: 600,
            color: COLORS.sage,
            letterSpacing: '0.02em',
          }}
        >
          <span
            style={{
              width: 12,
              height: 12,
              borderRadius: 99,
              backgroundColor: COLORS.brand,
            }}
          />
          <span>{KICKER}</span>
        </div>
      </div>

      {/* Live cursor dragging doc & clicking Extract */}
      <Cursor
        frame={frame}
        opacity={cursorOpacity}
        keyframes={[
          { frame: 10, x: 1560, y: 840 },
          { frame: b(1.5), x: 820, y: 512 },
          { frame: b(2.0), x: 1525, y: 512, click: true },
          { frame: b(2.6), x: 1600, y: 575 },
        ]}
        attachedBadge={
          !fileDropped ? (
            <div
              style={{
                padding: '14px 22px',
                borderRadius: 14,
                backgroundColor: COLORS.surface,
                border: `2px solid ${COLORS.brand}`,
                color: COLORS.textPrimary,
                fontFamily: FONTS.mono,
                fontSize: 24,
                fontWeight: 700,
                boxShadow: '0 18px 40px rgba(0,0,0,0.48)',
                whiteSpace: 'nowrap',
              }}
            >
              {DOC_FILENAME}
            </div>
          ) : undefined
        }
      />
    </AbsoluteFill>
  );
};
