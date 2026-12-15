import { describe, expect, it } from 'vitest';
import { reportError, scrubEvent } from '@/lib/monitoring';

describe('monitoring', () => {
  it('scrubs personal data from events before they are sent', () => {
    const event = scrubEvent({
      user: { email: 'officer@factory.bd', id: 'u1' } as { email?: string; id: string },
      request: { cookies: 'sb-access-token=secret', headers: { cookie: 'a=b', authorization: 'Bearer x', 'user-agent': 'ua' } },
    });
    expect(event.user).toEqual({ id: 'u1' });
    expect(event.request).toEqual({ headers: { 'user-agent': 'ua' } });
  });

  it('is a no-op without a DSN', () => {
    expect(() => reportError(new Error('boom'))).not.toThrow();
  });
});
