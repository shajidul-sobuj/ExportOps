import { describe, it, expect } from 'vitest';
import { purgeCompanyStorage, type StorageBucketLike } from '@/lib/storage/purge-company';

function fakeBucket(paths: string[]) {
  const store = new Set(paths);
  const removed: string[][] = [];
  const bucket: StorageBucketLike = {
    async list(prefix, { limit, offset }) {
      const names = new Map<string, boolean>();
      for (const p of store) {
        if (!p.startsWith(`${prefix}/`)) continue;
        const rest = p.slice(prefix.length + 1);
        const [head, ...tail] = rest.split('/');
        names.set(head, tail.length > 0 || names.get(head) === true);
      }
      const entries = [...names.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([name, isFolder]) => ({ name, id: isFolder ? null : `id-${name}` }));
      return { data: entries.slice(offset, offset + limit), error: null };
    },
    async remove(batch) {
      removed.push(batch);
      batch.forEach((p) => store.delete(p));
      return { error: null };
    },
  };
  return { bucket, store, removed };
}

describe('purgeCompanyStorage (S7)', () => {
  it('pages past 1000 entries and removes nested page images, leaving other companies alone', async () => {
    const own: string[] = [];
    for (let i = 0; i < 1203; i++) {
      own.push(`comp-a/doc-${String(i).padStart(4, '0')}/original.pdf`);
      if (i % 400 === 0) own.push(`comp-a/doc-${String(i).padStart(4, '0')}/page-1.jpg`);
    }
    const { bucket, store, removed } = fakeBucket([...own, 'comp-b/doc-1/original.pdf']);

    const count = await purgeCompanyStorage(bucket, 'comp-a');

    expect(count).toBe(own.length);
    expect([...store]).toEqual(['comp-b/doc-1/original.pdf']);
    expect(removed.every((batch) => batch.length <= 1000)).toBe(true);
  });

  it('fails closed when folders are nested deeper than expected', async () => {
    const { bucket, store } = fakeBucket(['comp-a/a/b/c/d/e.pdf']);
    await expect(purgeCompanyStorage(bucket, 'comp-a')).rejects.toThrow(/deeper/);
    expect(store.size).toBe(1);
  });
});
