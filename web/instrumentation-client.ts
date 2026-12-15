import { scrubEvent, SENTRY_DSN, SENTRY_RELEASE } from '@/lib/monitoring';

// Browser error reporting. Loaded only when a DSN is configured (no bundle cost otherwise).
if (SENTRY_DSN) {
  void import('@sentry/nextjs').then((Sentry) => {
    Sentry.init({
      dsn: SENTRY_DSN,
      release: SENTRY_RELEASE,
      environment: process.env.NEXT_PUBLIC_VERCEL_ENV || process.env.NODE_ENV,
      tracesSampleRate: 0.05,
      beforeSend: (event) => scrubEvent(event),
    });
  });
}
