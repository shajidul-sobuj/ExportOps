export async function register() {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN?.trim();
  if (!dsn) return;

  const Sentry = await import('@sentry/nextjs');
  Sentry.init({
    dsn,
    release: 'exportops-web@1.0.0',
    tracesSampleRate: 0.1,
    beforeSend(event) {
      if (event.user?.email) {
        delete event.user.email;
      }
      return event;
    },
  });
}
