import React from 'react';
import { FONTS } from '../../theme';

/**
 * A realistic (sample) commercial invoice drawn in HTML: letterhead with the
 * Bangla seller name, buyer/LC blocks, line-item table, totals and signature.
 * `marks` maps a field id to highlight progress 0..1; a marked field gets a
 * brand outline + numbered tag, matching the extraction panel.
 */
export type InvoiceMarkId = 'seller' | 'lc' | 'hs' | 'qty' | 'amount';

const PAPER = '#F4F6F1';
const INK = '#14201B';
const INK2 = '#4E5D56';
const RULE = '#CCD5CF';
const MARK = '#1F8F5F';

const Mark: React.FC<{ n: number; p: number; children: React.ReactNode; block?: boolean; noTag?: boolean }> = ({
  n,
  p,
  children,
  block,
  noTag,
}) => (
  <span style={{ position: 'relative', display: block ? 'block' : 'inline-block' }}>
    {children}
    {p > 0.01 && (
      <>
        <span
          style={{
            position: 'absolute',
            inset: '-6px -8px',
            borderRadius: 8,
            border: `3px solid ${MARK}`,
            background: `rgba(65,183,132,${(0.16 * p).toFixed(3)})`,
            opacity: p,
            transform: `scale(${(1.08 - 0.08 * p).toFixed(3)})`,
          }}
        />
        {!noTag && <span
          style={{
            position: 'absolute',
            top: '50%',
            left: -44,
            marginTop: -14,
            width: 28,
            height: 28,
            borderRadius: 99,
            background: MARK,
            color: '#fff',
            fontFamily: FONTS.mono,
            fontSize: 17,
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: p,
          }}
        >
          {n}
        </span>}
      </>
    )}
  </span>
);

const ITEMS = [
  { desc: "Men's knit polo shirt", sub: '100% cotton · 220 GSM', hs: '6105.10', qty: '4,000', unit: '9.00', amt: '36,000.00' },
  { desc: "Ladies' knit T-shirt", sub: '95/5 cotton elastane', hs: '6109.10', qty: '2,000', unit: '8.00', amt: '16,000.00' },
];

const label: React.CSSProperties = {
  fontFamily: FONTS.mono,
  fontSize: 14,
  fontWeight: 700,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  color: INK2,
  marginBottom: 6,
};

export const InvoicePaper: React.FC<{
  width?: number;
  marks: Partial<Record<InvoiceMarkId, number>>;
  style?: React.CSSProperties;
}> = ({ width = 760, marks, style }) => {
  const m = (id: InvoiceMarkId) => marks[id] ?? 0;
  const cell: React.CSSProperties = { padding: '12px 10px', borderBottom: `1.5px solid ${RULE}` };
  const num: React.CSSProperties = { ...cell, textAlign: 'right', fontFamily: FONTS.mono, fontVariantNumeric: 'tabular-nums' };

  return (
    <div
      style={{
        width,
        background: PAPER,
        borderRadius: 10,
        padding: '30px 34px 26px',
        boxSizing: 'border-box',
        color: INK,
        fontFamily: FONTS.sans,
        boxShadow: '0 30px 80px -20px rgba(0,0,0,0.7)',
        ...style,
      }}
    >
      {/* Letterhead */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 20 }}>
        <div>
          <div style={{ fontFamily: FONTS.display, fontSize: 28, fontWeight: 800, letterSpacing: '-0.02em' }}>
            Sample Garments Ltd.
          </div>
          <Mark n={1} p={m('seller')}>
            <span style={{ fontFamily: FONTS.bengali, fontSize: 22, fontWeight: 600, color: '#165144', lineHeight: 1.5 }}>
              স্যাম্পল গার্মেন্টস লিমিটেড
            </span>
          </Mark>
          <div style={{ fontSize: 15, color: INK2, marginTop: 2 }}>Ashulia, Savar, Dhaka · Bangladesh</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontFamily: FONTS.mono, fontSize: 19, fontWeight: 800, letterSpacing: '0.12em' }}>COMMERCIAL INVOICE</div>
          <div style={{ fontFamily: FONTS.mono, fontSize: 16, color: INK2, marginTop: 6, fontVariantNumeric: 'tabular-nums' }}>
            No. INV-2026-0412
            <br />
            Date 2026-11-18
          </div>
        </div>
      </div>

      {/* Buyer / LC blocks */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginTop: 20 }}>
        <div style={{ border: `1.5px solid ${RULE}`, borderRadius: 8, padding: '12px 14px' }}>
          <div style={label}>Buyer</div>
          <div style={{ fontSize: 18, fontWeight: 700 }}>Sample Buyer GmbH</div>
          <div style={{ fontSize: 15, color: INK2 }}>Hamburg, Germany</div>
        </div>
        <div style={{ border: `1.5px solid ${RULE}`, borderRadius: 8, padding: '12px 14px' }}>
          <div style={label}>L/C No. · Terms</div>
          <Mark n={2} p={m('lc')}>
            <span style={{ fontFamily: FONTS.mono, fontSize: 18, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
              BD-LC-2026-019
            </span>
          </Mark>
          <div style={{ fontSize: 15, color: INK2 }}>FOB Chattogram → Hamburg</div>
        </div>
      </div>

      {/* Line items */}
      <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 18, fontSize: 16 }}>
        <thead>
          <tr style={{ background: '#E3E9E2' }}>
            {['Description', 'HS code', 'Qty (PCS)', 'Unit USD', 'Amount USD'].map((h, i) => (
              <th
                key={h}
                style={{ ...label, marginBottom: 0, padding: '10px 10px', textAlign: i === 0 ? 'left' : i === 1 ? 'left' : 'right' }}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ITEMS.map((it, i) => (
            <tr key={it.hs}>
              <td style={cell}>
                <div style={{ fontWeight: 700 }}>{it.desc}</div>
                <div style={{ fontSize: 14, color: INK2 }}>{it.sub}</div>
              </td>
              <td style={{ ...cell, fontFamily: FONTS.mono, fontVariantNumeric: 'tabular-nums' }}>
                <Mark n={3} p={m('hs')} noTag={i > 0}>{it.hs}</Mark>
              </td>
              <td style={num}>{it.qty}</td>
              <td style={num}>{it.unit}</td>
              <td style={num}>{it.amt}</td>
            </tr>
          ))}
          <tr>
            <td style={{ ...cell, borderBottom: 'none', fontWeight: 800, fontFamily: FONTS.mono, fontSize: 15, letterSpacing: '0.08em' }}>
              TOTAL
            </td>
            <td style={{ ...cell, borderBottom: 'none' }} />
            <td style={{ ...num, borderBottom: 'none', fontWeight: 800 }}>
              <Mark n={4} p={m('qty')}>6,000</Mark>
            </td>
            <td style={{ ...num, borderBottom: 'none' }} />
            <td style={{ ...num, borderBottom: 'none', fontWeight: 800, fontSize: 18 }}>
              <Mark n={5} p={m('amount')}>52,000.00</Mark>
            </td>
          </tr>
        </tbody>
      </table>

      {/* Footer */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 14, gap: 20 }}>
        <div style={{ fontSize: 14, color: INK2, fontStyle: 'italic' }}>Say: US Dollars Fifty-Two Thousand only</div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ width: 170, borderTop: `1.5px solid ${INK2}`, marginBottom: 4 }} />
          <div style={{ fontFamily: FONTS.mono, fontSize: 12, color: INK2, letterSpacing: '0.08em' }}>AUTHORISED SIGNATURE</div>
        </div>
      </div>
    </div>
  );
};
