import { describe, expect, it } from 'vitest';
import { BodyTooLargeError, readJsonBody } from '@/lib/api/read-json';

function post(body: BodyInit, headers: Record<string, string> = {}) {
  return new Request('http://localhost/api/x', { method: 'POST', body, headers, duplex: 'half' } as RequestInit);
}

describe('readJsonBody', () => {
  it('parses JSON under the cap, Bengali preserved', async () => {
    await expect(readJsonBody(post(JSON.stringify({ name: 'রপ্তানি', n: 2 })))).resolves.toEqual({ name: 'রপ্তানি', n: 2 });
  });

  it('rejects a declared Content-Length over the cap before reading', async () => {
    const req = post('{}', { 'content-length': String(2 * 1024 * 1024) });
    await expect(readJsonBody(req)).rejects.toBeInstanceOf(BodyTooLargeError);
  });

  it('rejects a streamed body that grows past the cap', async () => {
    const chunk = new TextEncoder().encode('x'.repeat(64 * 1024));
    let sent = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (sent++ < 40) controller.enqueue(chunk);
        else controller.close();
      },
    });
    await expect(readJsonBody(post(stream), 1024 * 1024)).rejects.toBeInstanceOf(BodyTooLargeError);
  });

  it('throws on invalid JSON so routes answer 400 invalid_json', async () => {
    await expect(readJsonBody(post('{nope'))).rejects.toBeInstanceOf(SyntaxError);
  });
});
