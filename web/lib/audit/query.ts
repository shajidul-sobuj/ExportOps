import { z } from 'zod';
import { formatDhakaDateTime } from '@/lib/format';
import { sanitizeCsvCell } from '@/lib/security/csv';
import { humanizeAction } from '@/lib/audit/labels';
import { UI_STRINGS, type UiLocale } from '@/lib/i18n/translations';

export const AUDIT_DEFAULT_LIMIT = 50;
export const AUDIT_MAX_LIMIT = 100;
export const AUDIT_CSV_MAX_ROWS = 10_000;
export const AUDIT_CSV_BATCH_SIZE = 500;

export const AUDIT_ENTITY_OPTIONS = [
  'document',
  'shipment',
  'lc',
  'bond_entry',
  'bond_utilization',
  'discrepancy',
  'membership',
  'invite',
  'company',
  'billing_invoice',
  'plan_request',
] as const;

export const AUDIT_ACTION_PREFIX_OPTIONS = [
  'document',
  'shipment',
  'lc',
  'bond',
  'discrepancy',
  'member',
  'company',
  'billing',
  'plan',
  'alerts',
  'sample_data',
] as const;

export type AuditActorKind = 'member' | 'former_member' | 'support' | 'system';

export interface AuditActor {
  id: string | null;
  name: string | null;
  email: string | null;
  kind?: AuditActorKind;
}

export interface AuditLogRowRaw {
  id: string | number;
  company_id?: string | null;
  user_id?: string | null;
  action: string;
  entity: string;
  entity_id?: string | null;
  after?: unknown;
  created_at: string;
}

export interface AuditLogItem {
  id: string;
  action: string;
  entity: string;
  entity_id: string | null;
  actor: AuditActor;
  details_preview: string | null;
  created_at: string;
}

export interface AuditCursor {
  created_at: string;
  id: string;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_TS_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const BIGINT_ID_RE = /^\d+$/;

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/**
 * Convert YYYY-MM-DD filters into UTC ISO bounds representing Asia/Dhaka (UTC+06:00) calendar days.
 * `fromIso` is inclusive (>=); `toExclusiveIso` is exclusive (< next Dhaka day 00:00:00+06:00).
 */
export function dhakaDayBounds(
  from?: string,
  to?: string
): { fromIso?: string; toExclusiveIso?: string } {
  const result: { fromIso?: string; toExclusiveIso?: string } = {};
  if (from && isValidIsoDate(from)) {
    result.fromIso = new Date(`${from}T00:00:00.000+06:00`).toISOString();
  }
  if (to && isValidIsoDate(to)) {
    const startMs = Date.parse(`${to}T00:00:00.000+06:00`);
    result.toExclusiveIso = new Date(startMs + 86_400_000).toISOString();
  }
  return result;
}

/** Normalize a Postgres/ISO timestamp so PostgREST `.or(...)` filters never choke on `+00:00`. */
export function normalizeCursorTimestamp(ts: string): string {
  return ts.endsWith('+00:00') ? `${ts.slice(0, -6)}Z` : ts;
}

export function encodeAuditCursor(cursor: AuditCursor): string {
  const payload: AuditCursor = {
    created_at: normalizeCursorTimestamp(cursor.created_at),
    id: String(cursor.id),
  };
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

export function decodeAuditCursor(raw: string): AuditCursor | null {
  if (!raw || raw.length > 256) return null;
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as Partial<AuditCursor>;
    if (typeof parsed.created_at !== 'string' || !ISO_TS_RE.test(parsed.created_at)) return null;
    if (Number.isNaN(Date.parse(parsed.created_at))) return null;
    const idStr =
      typeof parsed.id === 'number' && Number.isSafeInteger(parsed.id) && parsed.id >= 0
        ? String(parsed.id)
        : typeof parsed.id === 'string'
          ? parsed.id
          : '';
    if (!BIGINT_ID_RE.test(idStr)) return null;
    return {
      created_at: normalizeCursorTimestamp(parsed.created_at),
      id: idStr,
    };
  } catch {
    return null;
  }
}

export function escapeLikePrefix(prefix: string): string {
  return prefix.replace(/[\\%_]/g, '\\$&');
}

export function formatAuditDetailsPreview(after: unknown, maxLen = 160): string | null {
  if (after === null || after === undefined) return null;
  try {
    const serialized = typeof after === 'string' ? after : JSON.stringify(after);
    if (!serialized || serialized === '{}') return null;
    return serialized.slice(0, maxLen);
  } catch {
    return null;
  }
}

const optionalTrimmed = z.preprocess(
  (v) => (typeof v === 'string' ? (v.trim() === '' ? undefined : v.trim()) : undefined),
  z.string().optional()
);

export const auditLogQuerySchema = z
  .object({
    cursor: optionalTrimmed.refine((v) => !v || decodeAuditCursor(v) !== null, {
      message: 'Invalid pagination cursor.',
    }),
    limit: z.preprocess(
      (v) => (v === undefined || v === null || v === '' ? AUDIT_DEFAULT_LIMIT : Number(v)),
      z
        .number({ invalid_type_error: 'Limit must be an integer.' })
        .int('Limit must be an integer.')
        .min(1, 'Limit must be at least 1.')
        .max(AUDIT_MAX_LIMIT, `Limit cannot exceed ${AUDIT_MAX_LIMIT}.`)
    ),
    action: optionalTrimmed.refine((v) => !v || v.length <= 80, {
      message: 'Action filter is too long.',
    }),
    entity: optionalTrimmed.refine((v) => !v || (v.length <= 64 && /^[a-z0-9_]+$/i.test(v)), {
      message: 'Invalid entity filter.',
    }),
    from: optionalTrimmed.refine((v) => !v || isValidIsoDate(v), {
      message: 'From date must be YYYY-MM-DD.',
    }),
    to: optionalTrimmed.refine((v) => !v || isValidIsoDate(v), {
      message: 'To date must be YYYY-MM-DD.',
    }),
    format: z.preprocess(
      (v) => (v === undefined || v === null || v === '' ? 'json' : v),
      z.enum(['json', 'csv'])
    ),
    locale: z.preprocess(
      (v) => (v === 'bn' ? 'bn' : 'en'),
      z.enum(['en', 'bn'])
    ),
  })
  .superRefine((data, ctx) => {
    if (data.from && data.to && data.from > data.to) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['from'],
        message: 'From date cannot be after To date.',
      });
    }
  });

export type ParsedAuditLogQuery = z.infer<typeof auditLogQuerySchema>;

export function parseAuditLogSearchParams(searchParams: URLSearchParams) {
  return auditLogQuerySchema.safeParse({
    cursor: searchParams.get('cursor') ?? undefined,
    limit: searchParams.get('limit') ?? undefined,
    action: searchParams.get('action') ?? undefined,
    entity: searchParams.get('entity') ?? undefined,
    from: searchParams.get('from') ?? undefined,
    to: searchParams.get('to') ?? undefined,
    format: searchParams.get('format') ?? undefined,
    locale: searchParams.get('locale') ?? undefined,
  });
}

export const AUDIT_CSV_HEADERS = [
  'Timestamp (Asia/Dhaka)',
  'Actor Name',
  'Actor Email',
  'Action',
  'Action Label',
  'Entity',
  'Entity ID',
  'Details',
] as const;

export function formatCsvRow(cells: readonly unknown[]): string {
  return cells.map(sanitizeCsvCell).join(',');
}

export function mapAuditRows(
  rows: AuditLogRowRaw[],
  actors: Map<string, AuditActor>,
  locale: UiLocale = 'en'
): AuditLogItem[] {
  return rows.map((row) => {
    const uid = row.user_id ? String(row.user_id) : null;
    const action = String(row.action);
    let actor: AuditActor;
    if (!uid) {
      actor = { id: null, name: null, email: null, kind: 'system' };
    } else {
      const resolved = actors.get(uid);
      if (resolved && resolved.kind === 'member') {
        actor = resolved;
      } else if (action.startsWith('admin.')) {
        actor = {
          id: null,
          name: UI_STRINGS[locale]['audit.support_actor'],
          email: null,
          kind: 'support',
        };
      } else {
        actor = {
          id: null,
          name: UI_STRINGS[locale]['audit.former_member_actor'],
          email: null,
          kind: 'former_member',
        };
      }
    }
    return {
      id: String(row.id),
      action,
      entity: String(row.entity),
      entity_id: row.entity_id ? String(row.entity_id) : null,
      actor,
      details_preview: formatAuditDetailsPreview(row.after),
      created_at: String(row.created_at),
    };
  });
}

export function formatAuditActorLabel(item: AuditLogItem, locale: UiLocale = 'en'): string {
  if (item.actor.kind === 'support') {
    return UI_STRINGS[locale]['audit.support_actor'];
  }
  if (item.actor.kind === 'former_member') {
    return UI_STRINGS[locale]['audit.former_member_actor'];
  }
  if (item.actor.kind === 'system') {
    return UI_STRINGS[locale]['audit.system_actor'];
  }
  return item.actor.name ?? (item.actor.id ? '' : UI_STRINGS[locale]['audit.system_actor']);
}

export function buildAuditCsvRow(item: AuditLogItem, locale: UiLocale = 'en'): string {
  const actorName = formatAuditActorLabel(item, locale);
  const actorEmail =
    item.actor.kind === 'support' ||
    item.actor.kind === 'former_member' ||
    item.actor.kind === 'system'
      ? ''
      : (item.actor.email ?? '');
  return formatCsvRow([
    formatDhakaDateTime(item.created_at),
    actorName,
    actorEmail,
    item.action,
    humanizeAction(item.action, locale),
    item.entity,
    item.entity_id ?? '',
    item.details_preview ?? '',
  ]);
}
