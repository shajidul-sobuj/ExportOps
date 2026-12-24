import { vi } from 'vitest';

// Route tests mock the session client and assert writes on it. In production,
// createWriteClient returns the service-role client (see lib/supabase/write.ts and
// tests/write-client.test.ts, which unmocks it).
vi.mock('@/lib/supabase/write', () => ({
  createWriteClient: async <T,>(sessionClient: T): Promise<T> => sessionClient,
}));
