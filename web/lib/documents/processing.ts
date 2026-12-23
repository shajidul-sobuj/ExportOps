import type { DocStatus } from '@/lib/documents/constants';
import type { MessageKey } from '@/lib/i18n/translations';

/**
 * Per-document processing feedback: which of the four stages a document is
 * in, and what a failure means for the user (codes written by the worker in
 * worker/app/services/{pipeline,usage,render}.py and by web/lib/alerts/reaper.ts).
 */
export const STAGES: MessageKey[] = ['proc.stage_uploaded', 'proc.stage_reading', 'proc.stage_review', 'proc.stage_confirmed'];

export function stageIndex(status: DocStatus): number {
  switch (status) {
    case 'uploaded':
    case 'queued':
      return 0;
    case 'processing':
    case 'failed':
      return 1;
    case 'needs_review':
      return 2;
    case 'confirmed':
      return 3;
  }
}

/** True while the document is moving through upload and reading. */
export function isInFlight(status: DocStatus): boolean {
  return status === 'uploaded' || status === 'queued' || status === 'processing';
}

export type FailureKind = 'plan' | 'busy' | 'file' | 'timeout' | 'setup' | 'unknown';

export interface FailureGuidance {
  kind: FailureKind;
  messageKey: MessageKey;
  /** Retrying the same file can help. */
  retryable: boolean;
  /** Manual entry in Review Studio is the practical way forward. */
  manualSuggested: boolean;
}

const GUIDANCE: Record<FailureKind, FailureGuidance> = {
  plan: { kind: 'plan', messageKey: 'proc.fail_plan', retryable: false, manualSuggested: true },
  busy: { kind: 'busy', messageKey: 'proc.fail_busy', retryable: true, manualSuggested: false },
  file: { kind: 'file', messageKey: 'proc.fail_file', retryable: false, manualSuggested: true },
  timeout: { kind: 'timeout', messageKey: 'proc.fail_timeout', retryable: true, manualSuggested: true },
  setup: { kind: 'setup', messageKey: 'proc.fail_setup', retryable: false, manualSuggested: true },
  unknown: { kind: 'unknown', messageKey: 'proc.fail_unknown', retryable: true, manualSuggested: true },
};

export function failureGuidance(errorMessage: string | null | undefined): FailureGuidance {
  const m = (errorMessage ?? '').toLowerCase();
  if (/^(plan_limit|daily_limit|pilot_expired|plan_expired)\b/.test(m)) return GUIDANCE.plan;
  if (m === 'timeout') return GUIDANCE.timeout;
  if (/overloaded|quota|rate limit|resource_exhausted|high demand|\b503\b|\b429\b/.test(m)) return GUIDANCE.busy;
  if (/empty|10 mb|corrupt|unreadable|no pages|decode image|file format|magic-byte|upload_url_failed/.test(m)) {
    return GUIDANCE.file;
  }
  if (/api key|api_key|not configured|must be configured|model is unavailable|location is not supported/.test(m)) {
    return GUIDANCE.setup;
  }
  return GUIDANCE.unknown;
}
