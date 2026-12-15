function resolveSupabaseOrigin() {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!raw) return 'https://*.supabase.co';
  try {
    return new URL(raw).origin;
  } catch {
    return 'https://*.supabase.co';
  }
}

const SUPABASE_HOST = resolveSupabaseOrigin();

const isDev = process.env.NODE_ENV !== 'production';

const cspDirectives = [
  "default-src 'self'",
  // 'unsafe-eval' is only needed by the dev server (React Refresh), never in production.
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  `img-src 'self' data: blob: ${SUPABASE_HOST} https://*.supabase.co`,
  "media-src 'self'",
  // Review Studio shows original PDFs from short-lived Supabase Storage signed URLs.
  `frame-src 'self' ${SUPABASE_HOST} https://*.supabase.co`,
  "object-src 'none'",
  `connect-src 'self' ${SUPABASE_HOST} https://*.supabase.co wss://*.supabase.co https://*.ingest.sentry.io https://*.ingest.us.sentry.io https://*.ingest.de.sentry.io`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: cspDirectives },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
