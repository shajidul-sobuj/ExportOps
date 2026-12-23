import { describe, expect, it } from 'vitest';
import { DOC_STATUSES } from '@/lib/documents/constants';
import { STAGES, failureGuidance, isInFlight, stageIndex } from '@/lib/documents/processing';
import { UI_STRINGS } from '@/lib/i18n/translations';

describe('document processing stages', () => {
  it('places every status on one of the four stages', () => {
    for (const s of DOC_STATUSES) {
      expect(stageIndex(s)).toBeGreaterThanOrEqual(0);
      expect(stageIndex(s)).toBeLessThan(STAGES.length);
    }
    expect(stageIndex('queued')).toBe(0);
    expect(stageIndex('processing')).toBe(1);
    expect(stageIndex('needs_review')).toBe(2);
    expect(stageIndex('confirmed')).toBe(3);
    expect(isInFlight('processing')).toBe(true);
    expect(isInFlight('needs_review')).toBe(false);
  });

  it.each([
    ['plan_limit', 'plan', false],
    ['pilot_expired', 'plan', false],
    ['plan_expired', 'plan', false],
    ['daily_limit', 'plan', false],
    ['timeout', 'timeout', true],
    ['extraction_failed: ServerError (Gemini model temporarily overloaded; retry shortly.)', 'busy', true],
    ['extraction_failed: ClientError (Gemini API quota/rate limit exceeded.)', 'busy', true],
    ['File exceeds the 10 MB size limit.', 'file', false],
    ['Could not open PDF file (corrupted or unreadable).', 'file', false],
    ['Invalid file format detected (failed magic-byte validation).', 'file', false],
    ['extraction_failed: ClientError (Invalid GEMINI_API_KEY configured on worker.)', 'setup', false],
    ['extraction_failed: KeyError', 'unknown', true],
    [null, 'unknown', true],
  ] as const)('maps %s to %s guidance', (msg, kind, retryable) => {
    const g = failureGuidance(msg);
    expect(g.kind).toBe(kind);
    expect(g.retryable).toBe(retryable);
    expect(UI_STRINGS.en[g.messageKey]).toBeTruthy();
    expect(UI_STRINGS.bn[g.messageKey]).toBeTruthy();
  });
});
