/**
 * Strip PostgREST filter punctuation and LIKE wildcards from user search input.
 */
export function sanitizeSearchQuery(raw: string): string {
  return raw
    .replace(/[,()%*\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 64);
}
