import { NextRequest, NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { requireCompanyAuth } from '@/lib/auth/tenancy';
import { apiError } from '@/lib/api/response';
import { todayDhakaIso } from '@/lib/format';
import { resolveAuditActors } from '@/lib/audit/actors';
import {
  AUDIT_CSV_BATCH_SIZE,
  AUDIT_CSV_HEADERS,
  AUDIT_CSV_MAX_ROWS,
  buildAuditCsvRow,
  decodeAuditCursor,
  dhakaDayBounds,
  encodeAuditCursor,
  escapeLikePrefix,
  formatAuditDetailsPreview,
  formatCsvRow,
  normalizeCursorTimestamp,
  parseAuditLogSearchParams,
  type AuditActor,
  type AuditCursor,
  type AuditLogItem,
  type AuditLogRowRaw,
  type ParsedAuditLogQuery,
} from '@/lib/audit/query';

export const dynamic = 'force-dynamic';

async function fetchAuditBatch(
  supabase: SupabaseClient,
  companyId: string,
  query: ParsedAuditLogQuery,
  cursor: AuditCursor | null,
  batchLimit: number
): Promise<{ rows: AuditLogRowRaw[]; error: unknown }> {
  let q = supabase
    .from('audit_log')
    .select('id, company_id, user_id, action, entity, entity_id, after, created_at')
    .eq('company_id', companyId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(batchLimit);

  if (query.action) {
    q = q.ilike('action', `${escapeLikePrefix(query.action)}%`);
  }
  if (query.entity) {
    q = q.eq('entity', query.entity);
  }

  const { fromIso, toExclusiveIso } = dhakaDayBounds(query.from, query.to);
  if (fromIso) {
    q = q.gte('created_at', fromIso);
  }
  if (toExclusiveIso) {
    q = q.lt('created_at', toExclusiveIso);
  }
  if (cursor) {
    q = q.or(
      `created_at.lt.${cursor.created_at},and(created_at.eq.${cursor.created_at},id.lt.${cursor.id})`
    );
  }

  const { data, error } = await q;
  if (error) {
    return { rows: [], error };
  }
  return { rows: (data ?? []) as AuditLogRowRaw[], error: null };
}

function mapAuditRows(
  rows: AuditLogRowRaw[],
  actors: Map<string, AuditActor>
): AuditLogItem[] {
  return rows.map((row) => {
    const uid = row.user_id ? String(row.user_id) : null;
    const actor: AuditActor = uid
      ? (actors.get(uid) ?? { id: uid, name: null, email: null })
      : { id: null, name: null, email: null };
    return {
      id: String(row.id),
      action: String(row.action),
      entity: String(row.entity),
      entity_id: row.entity_id ? String(row.entity_id) : null,
      actor,
      details_preview: formatAuditDetailsPreview(row.after),
      created_at: String(row.created_at),
    };
  });
}

export async function GET(request: NextRequest) {
  const auth = await requireCompanyAuth({ roles: ['owner', 'admin'] });
  if (!auth.ok) return auth.response;

  const parsed = parseAuditLogSearchParams(request.nextUrl.searchParams);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return apiError(400, 'invalid_query', firstIssue?.message ?? 'Invalid query parameters.');
  }

  const query = parsed.data;
  const initialCursor = query.cursor ? decodeAuditCursor(query.cursor) : null;
  const supabase = await createClient();
  const { activeCompany, user, isDemoMode } = auth.ctx;

  if (query.format === 'csv') {
    const firstBatchSize = Math.min(AUDIT_CSV_BATCH_SIZE, AUDIT_CSV_MAX_ROWS);
    const firstBatch = await fetchAuditBatch(
      supabase,
      activeCompany.id,
      query,
      initialCursor,
      firstBatchSize
    );
    if (firstBatch.error) {
      return apiError(500, 'audit_log_fetch_failed', 'Could not load audit log.');
    }

    const encoder = new TextEncoder();
    const actorCache = new Map<string, AuditActor>();
    const locale = query.locale;

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          controller.enqueue(encoder.encode(`\uFEFF${formatCsvRow(AUDIT_CSV_HEADERS)}\r\n`));

          let currentRows = firstBatch.rows;
          let lastBatchLimit = firstBatchSize;
          let emitted = 0;

          while (currentRows.length > 0 && emitted < AUDIT_CSV_MAX_ROWS) {
            const remaining = AUDIT_CSV_MAX_ROWS - emitted;
            const slice = currentRows.slice(0, remaining);
            const userIds = slice
              .map((r) => (r.user_id ? String(r.user_id) : ''))
              .filter(Boolean);

            await resolveAuditActors({
              supabase,
              userIds,
              currentUser: { id: user.id, email: user.email },
              isDemoMode,
              cache: actorCache,
            });

            const items = mapAuditRows(slice, actorCache);
            const chunk = items.map((item) => `${buildAuditCsvRow(item, locale)}\r\n`).join('');
            if (chunk) {
              controller.enqueue(encoder.encode(chunk));
            }
            emitted += items.length;

            if (emitted >= AUDIT_CSV_MAX_ROWS || currentRows.length < lastBatchLimit) {
              break;
            }

            const last = slice[slice.length - 1];
            const nextCursor: AuditCursor = {
              created_at: normalizeCursorTimestamp(String(last.created_at)),
              id: String(last.id),
            };
            const nextLimit = Math.min(AUDIT_CSV_BATCH_SIZE, AUDIT_CSV_MAX_ROWS - emitted);
            lastBatchLimit = nextLimit;
            const nextBatch = await fetchAuditBatch(
              supabase,
              activeCompany.id,
              query,
              nextCursor,
              nextLimit
            );
            if (nextBatch.error || nextBatch.rows.length === 0) {
              break;
            }
            currentRows = nextBatch.rows;
          }

          controller.close();
        } catch (err) {
          controller.error(err);
        }
      },
    });

    const filename = `exportops-audit-log-${todayDhakaIso()}.csv`;
    return new NextResponse(stream, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  const { rows, error } = await fetchAuditBatch(
    supabase,
    activeCompany.id,
    query,
    initialCursor,
    query.limit + 1
  );

  if (error) {
    return apiError(500, 'audit_log_fetch_failed', 'Could not load audit log.');
  }

  const hasMore = rows.length > query.limit;
  const pageRows = hasMore ? rows.slice(0, query.limit) : rows;
  const userIds = pageRows
    .map((r) => (r.user_id ? String(r.user_id) : ''))
    .filter(Boolean);

  const actors = await resolveAuditActors({
    supabase,
    userIds,
    currentUser: { id: user.id, email: user.email },
    isDemoMode,
  });

  const items = mapAuditRows(pageRows, actors);
  const lastItem = pageRows[pageRows.length - 1];
  const nextCursor =
    hasMore && lastItem
      ? encodeAuditCursor({
          created_at: String(lastItem.created_at),
          id: String(lastItem.id),
        })
      : null;

  return NextResponse.json(
    {
      items,
      next_cursor: nextCursor,
      has_more: hasMore,
      limit: query.limit,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    }
  );
}
