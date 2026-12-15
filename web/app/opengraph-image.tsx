import { ImageResponse } from 'next/og';

export const alt = 'ExportOps — catch LC and document errors before the bank does';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/** Social preview card for every public page (brand colours from tailwind.config.ts). */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '72px 80px',
          background: '#F6F8F4',
          color: '#10231D',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: 16,
              background: '#165144',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#D2E3AA',
              fontSize: 34,
              fontWeight: 700,
            }}
          >
            E
          </div>
          <div style={{ display: 'flex', fontSize: 36, fontWeight: 700 }}>
            <span>Export</span>
            <span style={{ color: '#2E8F64' }}>Ops</span>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div style={{ display: 'flex', flexDirection: 'column', fontSize: 68, fontWeight: 700, lineHeight: 1.08 }}>
            <span>Catch LC &amp; document errors</span>
            <span style={{ color: '#165144' }}>before the bank does.</span>
          </div>
          <div style={{ fontSize: 28, color: '#4A5C55', maxWidth: 900 }}>
            Pre-shipment document checks, LC tracking and bonded-fabric balances for Bangladesh RMG exporters.
          </div>
        </div>

        <div style={{ display: 'flex', gap: 16, fontSize: 22, color: '#165144' }}>
          {['Invoice · Packing List · LC · B/L · UD', 'English & Bengali', 'Bank Pack in one click'].map((t) => (
            <div
              key={t}
              style={{
                display: 'flex',
                padding: '10px 18px',
                borderRadius: 999,
                border: '2px solid #41B784',
                background: '#E7F1D3',
              }}
            >
              {t}
            </div>
          ))}
        </div>
      </div>
    ),
    size
  );
}
