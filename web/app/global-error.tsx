'use client';

import { useEffect } from 'react';
import { reportError } from '@/lib/monitoring';

/** Last-resort boundary for errors in the root layout. Renders its own document, so styles are inline. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    reportError(error, { digest: error.digest, boundary: 'global' });
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: 'system-ui, sans-serif', background: '#F6F8F7', color: '#141A17' }}>
        <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, textAlign: 'center' }}>
          <div style={{ maxWidth: 420 }}>
            <h1 style={{ fontSize: 22, margin: '0 0 8px' }}>ExportOps could not load</h1>
            <p style={{ fontSize: 14, lineHeight: 1.5, color: '#3D4843', margin: '0 0 20px' }}>
              Something went wrong on our side. Your data is safe. Try again in a moment.
              {error.digest ? ` Reference: ${error.digest}` : ''}
            </p>
            <button
              type="button"
              onClick={reset}
              style={{ background: '#165144', color: '#fff', border: 0, borderRadius: 8, padding: '10px 18px', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}
            >
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
