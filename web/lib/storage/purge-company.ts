const PAGE_SIZE = 1000;
// Generous ceiling on listed entries so a pathological bucket cannot loop forever.
const MAX_ENTRIES = 1_000_000;

interface StorageEntry {
  name: string;
  id: string | null;
}

export interface StorageBucketLike {
  list(
    path: string,
    options: { limit: number; offset: number }
  ): Promise<{ data: StorageEntry[] | null; error: unknown }>;
  remove(paths: string[]): Promise<{ error: unknown }>;
}

async function collectFiles(bucket: StorageBucketLike, root: string): Promise<string[]> {
  const files: string[] = [];
  const queue: string[] = [root];
  let seen = 0;
  // Breadth-first walk with no depth limit: any layout a client managed to create is removed.
  while (queue.length > 0) {
    const prefix = queue.shift() as string;
    for (let offset = 0; ; offset += PAGE_SIZE) {
      const { data, error } = await bucket.list(prefix, { limit: PAGE_SIZE, offset });
      if (error) throw new Error(`storage list failed for ${prefix}`, { cause: error });
      const entries = data ?? [];
      seen += entries.length;
      if (seen > MAX_ENTRIES) throw new Error('storage purge exceeded entry budget');
      for (const entry of entries) {
        const path = `${prefix}/${entry.name}`;
        // Supabase lists folders with id === null.
        if (entry.id === null) queue.push(path);
        else files.push(path);
      }
      if (entries.length < PAGE_SIZE) break;
    }
  }
  return files;
}

/**
 * Deletes every object under `{companyId}/` in the documents bucket, paging past the
 * 1000-entry list limit and walking folders at any depth (originals and page images).
 * Returns the number of objects removed.
 */
export async function purgeCompanyStorage(bucket: StorageBucketLike, companyId: string): Promise<number> {
  const files = await collectFiles(bucket, companyId);
  for (let i = 0; i < files.length; i += PAGE_SIZE) {
    const { error } = await bucket.remove(files.slice(i, i + PAGE_SIZE));
    if (error) throw new Error('storage remove failed', { cause: error });
  }
  const { data: left, error: verifyError } = await bucket.list(companyId, { limit: 1, offset: 0 });
  if (verifyError || (left ?? []).length > 0) {
    throw new Error('storage purge incomplete', { cause: verifyError ?? undefined });
  }
  return files.length;
}
