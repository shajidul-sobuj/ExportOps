import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { COLORS, EASE_OUT, FONTS } from '../../theme';
import {
  Bar,
  Chip,
  DocCard,
  DrawLine,
  easeOutProgress,
  GlitchSlice,
  S4_HANDOFF,
} from '../kit';
import { b } from '../timeline';

const EYEBROW = 'CROSS-DOCUMENT VALIDATION · SHP-2026-0412';
const R13_LABEL = 'R13 · −60 PCS';
const R03_LABEL = 'R03';
const LC_MAX_SCALE = 145000;
const LC_TOLERANCE_CAP = 126000;
const LC_TARGET = 130000;

export const S4Mismatch: React.FC = () => {
  const frame = useCurrentFrame();

  // Beat 0 -> 1.2: Invoice glides from center into left slot; Packing List glides in on right
  const cardsP = easeOutProgress(frame, 0, b(1.15));
  const leftOffset = interpolate(cardsP, [0, 1], [320, 0]);
  const rightOffset = interpolate(cardsP, [0, 1], [140, 0]);

  // Beat 1.5 -> 2.8: Connector line draws between Invoice 6,000 PCS and Packing List 5,940 PCS
  const lineP = easeOutProgress(frame, b(1.5), b(1.2));

  // Beat 3.0: Red slice-glitch triggers, qty mismatch turns red, chip "R13 · −60 PCS" pins
  const glitchTrigger = b(3.0);
  const mismatchActive = frame >= glitchTrigger;
  const r13Pin = easeOutProgress(frame, b(3.15), 12);

  // Beat 4.2 -> 5.0: LC utilisation panel rises underneath
  const lcPanelP = easeOutProgress(frame, b(4.2), 18);

  // Beat 5.0 -> 7.5: LC utilisation bar counts USD 0 -> 130,000.00 crossing dashed "+5% max USD 126,000.00"
  const lcFillP = easeOutProgress(frame, b(5.0), b(2.5));
  const lcValue = interpolate(lcFillP, [0, 1], [0, LC_TARGET]);
  const lcBreached = lcValue >= LC_TOLERANCE_CAP;
  const r03Pin = easeOutProgress(frame, b(7.5), 12);

  const lcValueFormatted = `USD ${lcValue.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.canvas,
        overflow: 'hidden',
      }}
    >
      {/* Subtle architectural frame */}
      <div
        style={{
          position: 'absolute',
          inset: 32,
          border: `2px solid ${COLORS.border}`,
          borderRadius: 24,
          pointerEvents: 'none',
        }}
      />

      {/* Eyebrow */}
      <div
        style={{
          position: 'absolute',
          top: 72,
          left: 72,
          right: 72,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Chip label={EYEBROW} tone="sage" size="sm" showDot />
        <Chip
          label={
            r03Pin > 0.2
              ? '2 DISCREPANCIES FOUND'
              : mismatchActive
                ? '1 DISCREPANCY FOUND'
                : 'CHECKING RULES'
          }
          tone={mismatchActive ? 'error' : 'neutral'}
          size="sm"
          showDot
        />
      </div>

      {/* Upper comparison stage wrapped in GlitchSlice on beat 3.0 */}
      <GlitchSlice
        frame={frame}
        triggerFrame={glitchTrigger}
        duration={10}
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
        }}
      >
        {/* Left: Commercial Invoice Card */}
        <div
          style={{
            position: 'absolute',
            left: 72,
            top: 162,
            transform: `translateX(${leftOffset.toFixed(1)}px)`,
          }}
        >
          <DocCard
            width={738}
            size="md"
            code="CI"
            title="Commercial Invoice"
            subtitle="INV-2026-0412"
            statusTag={mismatchActive ? 'MISMATCH' : 'CONFIRMED'}
            statusTone={mismatchActive ? 'error' : 'brand'}
            fields={[
              {
                id: 'ci-seller',
                label: 'Seller',
                value: 'স্যাম্পল গার্মেন্টস লিমিটেড',
                isBengali: true,
              },
              {
                id: 'ci-amt',
                label: 'Invoice',
                value: 'USD 52,000.00',
                isMono: true,
              },
              {
                id: 'ci-qty',
                label: 'Quantity',
                value: '6,000 PCS',
                isMono: true,
                highlight: mismatchActive ? 'error' : 'brand',
                highlightProgress: 1,
              },
            ]}
          />
        </div>

        {/* Right: Packing List Card */}
        <div
          style={{
            position: 'absolute',
            left: 1110,
            top: 162,
            opacity: cardsP,
            transform: `translateX(${rightOffset.toFixed(1)}px)`,
          }}
        >
          <DocCard
            width={738}
            size="md"
            code="PL"
            title="Packing List"
            subtitle="PL-2026-0412"
            statusTag={mismatchActive ? 'MISMATCH' : 'DRAFT'}
            statusTone={mismatchActive ? 'error' : 'neutral'}
            fields={[
              {
                id: 'pl-buyer',
                label: 'Consignee',
                value: 'Nordic Apparel GmbH',
              },
              {
                id: 'pl-cartons',
                label: 'Cartons',
                value: '120 CTNS',
                isMono: true,
              },
              {
                id: 'pl-qty',
                label: 'Quantity',
                value: '5,940 PCS',
                isMono: true,
                highlight: mismatchActive ? 'error' : 'none',
                highlightProgress: mismatchActive ? 1 : 0,
              },
            ]}
          />
        </div>

        {/* Connector SVG line between Invoice Qty (810, y) and Packing List Qty (1110, y) */}
        <svg
          width={1920}
          height={1080}
          viewBox="0 0 1920 1080"
          style={{ position: 'absolute', inset: 0 }}
        >
          <DrawLine
            d={`M 810 ${S4_HANDOFF.r13.y} L 1110 ${S4_HANDOFF.r13.y}`}
            progress={lineP}
            stroke={mismatchActive ? COLORS.error : COLORS.brand}
            strokeWidth={4}
          />
          {lineP > 0.05 && (
            <circle
              cx={810}
              cy={S4_HANDOFF.r13.y}
              r={8}
              fill={mismatchActive ? COLORS.error : COLORS.brand}
            />
          )}
          {lineP > 0.96 && (
            <circle
              cx={1110}
              cy={S4_HANDOFF.r13.y}
              r={8}
              fill={mismatchActive ? COLORS.error : COLORS.brand}
            />
          )}
        </svg>
      </GlitchSlice>

      {/* Pinned Chip R13 · −60 PCS at exact S4_HANDOFF.r13 */}
      {r13Pin > 0.01 && (
        <div
          style={{
            position: 'absolute',
            left: S4_HANDOFF.r13.x,
            top: S4_HANDOFF.r13.y,
            transform: `translate(-50%, -50%) scale(${interpolate(r13Pin, [0, 1], [0.76, 1], { easing: EASE_OUT }).toFixed(3)})`,
            opacity: r13Pin,
            zIndex: 20,
          }}
        >
          <Chip label={R13_LABEL} tone="error" size="md" showDot />
        </div>
      )}

      {/* Lower Panel: Full-width LC Utilisation Bar with large value text */}
      {lcPanelP > 0.01 && (
        <div
          style={{
            position: 'absolute',
            left: 72,
            right: 72,
            top: 660,
            padding: '32px 42px 86px',
            borderRadius: 24,
            backgroundColor: COLORS.surface,
            border: `2.5px solid ${lcBreached ? COLORS.errorBorder : COLORS.borderStrong}`,
            opacity: lcPanelP,
            transform: `translateY(${((1 - lcPanelP) * 26).toFixed(1)}px)`,
            boxShadow: '0 26px 64px rgba(0,0,0,0.44)',
          }}
        >
          <Bar
            label="LC Utilisation · #BD-LC-2026-019"
            valueText={lcValueFormatted}
            percentText={`${Math.round((lcValue / 120000) * 100)}%`}
            fillRatio={lcValue / LC_MAX_SCALE}
            thresholdRatio={LC_TOLERANCE_CAP / LC_MAX_SCALE}
            thresholdLabel="+5% max USD 126,000.00"
            tone={lcBreached ? 'error' : 'brand'}
            height={36}
            labelSize={34}
            valueSize={38}
            percentSize={40}
            thresholdSize={22}
          />
        </div>
      )}

      {/* Pinned Chip R03 at exact S4_HANDOFF.r03 */}
      {r03Pin > 0.01 && (
        <div
          style={{
            position: 'absolute',
            left: S4_HANDOFF.r03.x,
            top: S4_HANDOFF.r03.y,
            transform: `translate(-50%, -50%) scale(${interpolate(r03Pin, [0, 1], [0.74, 1], { easing: EASE_OUT }).toFixed(3)})`,
            opacity: r03Pin,
            zIndex: 20,
          }}
        >
          <Chip label={R03_LABEL} tone="error" size="md" showDot />
        </div>
      )}
    </AbsoluteFill>
  );
};
