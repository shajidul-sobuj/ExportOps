/**
 * Error reporting. Sentry is loaded lazily and only when NEXT_PUBLIC_SENTRY_DSN is set, so it
 * adds nothing to the bundle or runtime when monitoring is off.
 */
export const SENTRY_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN?.trim() || '';

/** Release name: the deployed commit on Vercel, otherwise a fixed fallback. */
export const SENTRY_RELEASE = `exportops-web@${
  process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ||
  process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ||
  'local'
}`;

/** Strip personal data before an event leaves the app (user email, cookies, auth headers). */
export function scrubEvent<T extends { user?: { email?: string }; request?: { cookies?: unknown; headers?: Record<string, string> } }>(
  event: T
): T {
  if (event.user?.email) delete event.user.email;
  if (event.request) {
    delete event.request.cookies;
    if (event.request.headers) {
      delete event.request.headers.cookie;
      delete event.request.headers.authorization;
    }
  }
  return event;
}

export function reportError(error: unknown, context?: Record<string, unknown>): void {
  if (!SENTRY_DSN) return;
  void import('@sentry/nextjs')
    .then((Sentry) => Sentry.captureException(error, context ? { extra: context } : undefined))
    .catch(() => {});
}
