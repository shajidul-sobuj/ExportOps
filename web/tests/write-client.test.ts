import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.unmock('@/lib/supabase/write');

const hasDemoSessionCookie = vi.fn();
const adminClient = { kind: 'admin' };

vi.mock('@/lib/auth/demo', () => ({ hasDemoSessionCookie: () => hasDemoSessionCookie() }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => adminClient }));

describe('createWriteClient (0019 tenant write lockdown)', () => {
  beforeEach(() => hasDemoSessionCookie.mockReset());

  it('returns the service-role client outside demo mode', async () => {
    hasDemoSessionCookie.mockResolvedValue(false);
    const { createWriteClient } = await import('@/lib/supabase/write');
    const session = { kind: 'session' };
    expect(await createWriteClient(session as never)).toBe(adminClient);
  });

  it('keeps the in-memory session client in demo mode', async () => {
    hasDemoSessionCookie.mockResolvedValue(true);
    const { createWriteClient } = await import('@/lib/supabase/write');
    const session = { kind: 'demo' };
    expect(await createWriteClient(session as never)).toBe(session);
  });
});
