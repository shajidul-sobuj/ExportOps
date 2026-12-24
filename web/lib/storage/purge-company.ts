const PAGE_SIZE = 1000;
const MAX_DEPTH = 4;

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

async function collectFiles(bucket: StorageBucketLike, prefix: string, depth: number, out: string[]) {
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await bucket.list(prefix, { limit: PAGE_SIZE, offset });
    if (error) throw new Error(`storage list failed for ${prefix}`, { cause: error });
    const entries = data ?? [];
    for (const entry of entries) {
      const path = `${prefix}/${entry.name}`;
      // Supabase lists folders with id === null.
      if (entry.id === null) {
        // Fail closed: a deeper layout than expected must not leave files behind.
        if (depth >= MAX_DEPTH) throw new Error(`storage folder deeper than ${MAX_DEPTH} levels: ${path}`);
        await collectFiles(bucket, path, depth + 1, out);
      } else {
        out.push(path);
      }
    }
    if (entries.length < PAGE_SIZE) return;
  }
}

/**
 * Deletes every object under `{companyId}/` in the documents bucket, paging past the
 * 1000-entry list limit and recursing into document folders (originals and page images).
 * Returns the number of objects removed.
 */
export async function purgeCompanyStorage(bucket: StorageBucketLike, companyId: string): Promise<number> {
  const files: string[] = [];
  await collectFiles(bucket, companyId, 1, files);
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
