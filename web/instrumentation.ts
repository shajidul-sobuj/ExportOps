import type { Instrumentation } from 'next';
import { scrubEvent, SENTRY_DSN, SENTRY_RELEASE } from '@/lib/monitoring';

export async function register() {
  if (!SENTRY_DSN) return;

  const Sentry = await import('@sentry/nextjs');
  Sentry.init({
    dsn: SENTRY_DSN,
    release: SENTRY_RELEASE,
    environment: process.env.VERCEL_ENV || process.env.NODE_ENV,
    tracesSampleRate: 0.1,
    beforeSend: (event) => scrubEvent(event),
  });
}

/** Reports errors thrown in route handlers, server components and middleware. */
export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (!SENTRY_DSN) return;
  const Sentry = await import('@sentry/nextjs');
  Sentry.captureRequestError(...args);
};
