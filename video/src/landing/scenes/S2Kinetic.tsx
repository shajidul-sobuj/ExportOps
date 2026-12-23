import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { COLORS, EASE_OUT, FONTS } from '../../theme';
import { easeOutProgress, smoothSpring } from '../kit';
import { b } from '../timeline';

/**
 * S2 — "Five [paper docs] documents." → docs stack → stack becomes a green tile
 * that grows to fill the frame → "One answer.". One continuous shot, beats via b().
 */
const WORD_FIVE = 'Five';
const WORD_DOCS = 'documents.';
const PHRASE_ANSWER = 'One answer.';

type Doc = { title: string; strip: string; value: string; bn?: string; beat: number; tilt: number };
const DOCS: Doc[] = [
  { title: 'Invoice', strip: '#41B784', value: 'USD 52,000.00', beat: 0.75, tilt: -5 },
  { title: 'Packing List', strip: '#D2E3AA', value: '5,940 PCS', beat: 1.25, tilt: 3 },
  { title: 'Letter of Credit', strip: '#2C8C66', value: 'LC-2026-88412', beat: 1.75, tilt: -2 },
  { title: 'Bill of Lading', strip: '#9CC9A8', value: 'CTG → HAM', beat: 2.25, tilt: 4 },
  { title: 'UD', strip: '#165144', value: 'BGMEA-4419', bn: 'ইউটিলাইজেশন ডিক্লারেশন', beat: 2.75, tilt: -3 },
];

const CARD_W = 210;
const CARD_H = 274;
const GAP = 22;
const PAPER = '#EEF2EC';
const INK = '#0C1814';

// Beat marks inside the scene (6 beats total)
const DOCS_WORD_AT = 3.25;
const GATHER_AT = 4.1;
const TILE_AT = 4.6;
const ANSWER_AT = 4.8;

const PaperDoc: React.FC<{ doc: Doc }> = ({ doc }) => (
  <div
    style={{
      width: CARD_W,
      height: CARD_H,
      borderRadius: 14,
      background: PAPER,
      boxShadow: '0 18px 40px -18px rgba(0,0,0,0.75), 0 2px 0 rgba(255,255,255,0.4) inset',
      overflow: 'hidden',
      display: 'flex',
      flexDirection: 'column',
    }}
  >
    <div style={{ height: 14, background: doc.strip }} />
    <div style={{ padding: '16px 16px 0', display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
      <div
        style={{
          fontFamily: FONTS.display,
          fontWeight: 700,
          fontSize: 27,
          lineHeight: 1.05,
          letterSpacing: '-0.02em',
          color: INK,
          minHeight: 56,
        }}
      >
        {doc.title}
      </div>
      {[0.92, 0.7, 0.84].map((w, i) => (
        <div key={i} style={{ height: 7, width: `${w * 100}%`, borderRadius: 4, background: '#C9D3CC' }} />
      ))}
      {doc.bn ? (
        <div style={{ fontFamily: FONTS.bengali, fontSize: 16, fontWeight: 600, color: '#2C5A45', lineHeight: 1.3 }}>
          {doc.bn}
        </div>
      ) : (
        <div style={{ height: 7, width: '56%', borderRadius: 4, background: '#C9D3CC' }} />
      )}
      <div
        style={{
          marginTop: 'auto',
          marginBottom: 14,
          fontFamily: FONTS.mono,
          fontSize: 17,
          fontWeight: 700,
          color: '#165144',
          fontVariantNumeric: 'tabular-nums',
          borderTop: '1.5px dashed #B9C6BE',
          paddingTop: 9,
        }}
      >
        {doc.value}
      </div>
    </div>
  </div>
);

export const S2Kinetic: React.FC = () => {
  const frame = useCurrentFrame();

  // "Five" blur-in
  const fiveIn = easeOutProgress(frame, 0, 12);

  // Gather: docs slide to the centre into a stack; words leave
  const gather = easeOutProgress(frame, b(GATHER_AT), b(0.5));
  const wordsOut = easeOutProgress(frame, b(GATHER_AT), b(0.35));

  // Tile: top of the stack turns brand green and grows to full frame
  const tile = interpolate(frame, [b(TILE_AT), b(ANSWER_AT)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT,
  });
  const answerIn = easeOutProgress(frame, b(ANSWER_AT) - 4, 12);
  const answerPush = interpolate(frame, [b(ANSWER_AT), b(6)], [0.97, 1.03], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Row layout: "Five" (≈ 330px) + 5 cards
  const rowW = 330 + 40 + DOCS.length * CARD_W + (DOCS.length - 1) * GAP;
  const rowLeft = (1920 - rowW) / 2;
  const cardsLeft = rowLeft + 330 + 40;
  const rowTop = 540 - CARD_H / 2 - 40;

  const docsWordIn = easeOutProgress(frame, b(DOCS_WORD_AT), 14);

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.canvas, overflow: 'hidden' }}>
      {/* "Five" */}
      <div
        style={{
          position: 'absolute',
          left: rowLeft,
          top: rowTop + CARD_H / 2 - 96,
          fontFamily: FONTS.display,
          fontSize: 176,
          fontWeight: 800,
          letterSpacing: '-0.04em',
          color: COLORS.textPrimary,
          lineHeight: 1,
          opacity: fiveIn * (1 - wordsOut),
          filter: `blur(${((1 - fiveIn) * 14 + wordsOut * 10).toFixed(1)}px)`,
          transform: `translateX(${(-wordsOut * 60).toFixed(1)}px)`,
        }}
      >
        {WORD_FIVE}
      </div>

      {/* "documents." under the cards */}
      <div
        style={{
          position: 'absolute',
          left: cardsLeft,
          top: rowTop + CARD_H + 26,
          width: DOCS.length * CARD_W + (DOCS.length - 1) * GAP,
          textAlign: 'right',
          fontFamily: FONTS.serif,
          fontStyle: 'italic',
          fontSize: 150,
          lineHeight: 1,
          color: COLORS.brand,
          opacity: docsWordIn * (1 - wordsOut),
          filter: `blur(${((1 - docsWordIn) * 12 + wordsOut * 10).toFixed(1)}px)`,
          transform: `translateY(${((1 - docsWordIn) * 24 + wordsOut * 30).toFixed(1)}px)`,
        }}
      >
        {WORD_DOCS}
      </div>

      {/* Paper documents: drop in on half-beats, then gather into a centred stack */}
      {DOCS.map((doc, i) => {
        const start = b(doc.beat);
        if (frame < start - 2) return null;
        const drop = smoothSpring(frame, start, 220, 30);
        const rowX = cardsLeft + i * (CARD_W + GAP);
        const stackX = 960 - CARD_W / 2 + (i - 2) * 6;
        const x = interpolate(gather, [0, 1], [rowX, stackX]);
        const y = interpolate(gather, [0, 1], [rowTop, 540 - CARD_H / 2 + (i - 2) * -4]);
        const tilt = interpolate(gather, [0, 1], [doc.tilt, (i - 2) * 2.5]);
        const isLatest = frame >= start && frame < start + b(0.5);
        const hideUnderTile = tile > 0 && i < DOCS.length - 1 ? 1 - Math.min(1, tile * 3) : 1;

        return (
          <div
            key={doc.title}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              opacity: Math.min(1, drop * 1.4) * hideUnderTile,
              transform: `translateY(${((1 - drop) * -90).toFixed(1)}px) rotate(${(tilt * (0.4 + 0.6 * drop)).toFixed(2)}deg) scale(${(isLatest ? 1.04 : 1).toFixed(3)})`,
              transformOrigin: '50% 100%',
              filter: `blur(${((1 - drop) * 6).toFixed(1)}px)`,
              zIndex: i,
            }}
          >
            <PaperDoc doc={doc} />
          </div>
        );
      })}

      {/* Green tile grows from the stack to fill the frame */}
      {tile > 0 && (
        <div
          style={{
            position: 'absolute',
            left: interpolate(tile, [0, 1], [960 - CARD_W / 2, 0]),
            top: interpolate(tile, [0, 1], [540 - CARD_H / 2, 0]),
            width: interpolate(tile, [0, 1], [CARD_W, 1920]),
            height: interpolate(tile, [0, 1], [CARD_H, 1080]),
            borderRadius: interpolate(tile, [0, 1], [14, 0]),
            background: COLORS.brand,
            opacity: Math.min(1, tile * 4),
            zIndex: 20,
          }}
        />
      )}

      {/* "One answer." */}
      {frame >= b(ANSWER_AT) - 4 && (
        <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', zIndex: 30 }}>
          <div
            style={{
              fontFamily: FONTS.display,
              fontSize: 210,
              fontWeight: 800,
              letterSpacing: '-0.04em',
              color: COLORS.canvas,
              lineHeight: 1,
              opacity: answerIn,
              filter: `blur(${((1 - answerIn) * 10).toFixed(1)}px)`,
              transform: `scale(${(answerPush * interpolate(answerIn, [0, 1], [0.94, 1])).toFixed(4)})`,
            }}
          >
            {PHRASE_ANSWER}
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
