/**
 * Read a JSON request body with a size cap.
 *
 * `Request.json()` buffers bodies of any size, and zod 3 can exhaust memory
 * validating oversized collections (GHSA-mrhx-c7xc-m3w5). Every API route reads
 * JSON through this helper so a body over the cap is rejected before parsing.
 * Throws on oversize or invalid JSON; callers already map a throw to 400.
 */
export const DEFAULT_JSON_LIMIT = 1024 * 1024; // 1 MB

export class BodyTooLargeError extends Error {
  constructor(limit: number) {
    super(`Request body exceeds ${limit} bytes.`);
    this.name = 'BodyTooLargeError';
  }
}

export async function readJsonBody<T = unknown>(
  request: Request,
  limit: number = DEFAULT_JSON_LIMIT
): Promise<T> {
  const declared = Number(request.headers.get('content-length') ?? '');
  if (Number.isFinite(declared) && declared > limit) {
    throw new BodyTooLargeError(limit);
  }
  if (!request.body) {
    throw new SyntaxError('Empty request body.');
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.byteLength;
    if (received > limit) {
      await reader.cancel().catch(() => {});
      throw new BodyTooLargeError(limit);
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return JSON.parse(new TextDecoder().decode(bytes)) as T;
}
