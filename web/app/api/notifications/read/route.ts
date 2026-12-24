import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createWriteClient } from '@/lib/supabase/write';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAuthContext } from '@/lib/auth/tenancy';
import { fetchPlatformAdminNotifications } from '@/lib/alerts/platform-feed';
import { apiError } from '@/lib/api/response';
import { readJsonBody } from '@/lib/api/read-json';

const UuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PlatformKeyRegex = /^platform-[a-z]+-[a-zA-Z0-9_-]{1,80}$/;

const AlertIdSchema = z
  .string()
  .min(1)
  .max(120)
  .refine((v) => UuidRegex.test(v) || PlatformKeyRegex.test(v), 'Invalid alert_id format.');

const ReadSchema = z.object({
  alert_id: AlertIdSchema.optional(),
  unread: z.boolean().optional(),
  all: z.boolean().optional(),
  alert_keys: z.array(AlertIdSchema).max(100).optional(),
});

export async function POST(request: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return apiError(401, 'unauthenticated', 'Please sign in to continue.');
  }
  if (!ctx.activeCompany && !ctx.isPlatformAdmin) {
    return apiError(403, 'no_company', 'Create or join a company first.');
  }

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }

  const parsed = ReadSchema.safeParse(body);
  if (!parsed.success || (!parsed.data.alert_id && !parsed.data.all)) {
    return apiError(400, 'validation_error', 'Specify alert_id or all=true.');
  }

  const { user, activeCompany, isPlatformAdmin } = ctx;
  const nowIso = new Date().toISOString();
  const markAsUnread = Boolean(parsed.data.unread);

  if (parsed.data.all) {
    if (activeCompany) {
      const supabase = await createClient();
      const db = await createWriteClient(supabase);
      await db
        .from('alerts')
        .update({ read_at: nowIso })
        .eq('company_id', activeCompany.id)
        .is('read_at', null);
    }

    if (isPlatformAdmin) {
      try {
        const currentPlatform = await fetchPlatformAdminNotifications(50);
        const keys = new Set<string>(currentPlatform.map((item) => item.id));
        for (const extra of parsed.data.alert_keys ?? []) {
          if (extra.startsWith('platform-')) keys.add(extra);
        }
        if (keys.size > 0) {
          const admin = createAdminClient();
          const rows = Array.from(keys).map((alert_key) => ({
            user_id: user.id,
            alert_key,
            read_at: nowIso,
          }));
          await admin
            .from('notification_reads')
            .upsert(rows, { onConflict: 'user_id,alert_key' });
        }
      } catch {
        // Best-effort persistence if notification_reads is unavailable in a test mock
      }
    }

    return NextResponse.json({ ok: true, read_at: nowIso });
  }

  const alertId = parsed.data.alert_id!;

  if (alertId.startsWith('platform-')) {
    if (!isPlatformAdmin) {
      return apiError(403, 'forbidden', 'Platform admin access required.');
    }
    const admin = createAdminClient();
    if (markAsUnread) {
      await admin
        .from('notification_reads')
        .delete()
        .eq('user_id', user.id)
        .eq('alert_key', alertId);
      return NextResponse.json({ ok: true, read_at: null });
    }
    await admin
      .from('notification_reads')
      .upsert(
        { user_id: user.id, alert_key: alertId, read_at: nowIso },
        { onConflict: 'user_id,alert_key' }
      );
    return NextResponse.json({ ok: true, read_at: nowIso });
  }

  if (!activeCompany) {
    return apiError(403, 'no_company', 'No active company for workspace alert.');
  }

  const supabase = await createClient();

  const db = await createWriteClient(supabase);
  await db
    .from('alerts')
    .update({ read_at: markAsUnread ? null : nowIso })
    .eq('company_id', activeCompany.id)
    .eq('id', alertId);

  // Also keep notification_reads in sync if a row existed for this alert
  try {
    const admin = createAdminClient();
    if (markAsUnread) {
      await admin
        .from('notification_reads')
        .delete()
        .eq('user_id', user.id)
        .eq('alert_key', alertId);
    }
  } catch {
    // Non-fatal
  }

  return NextResponse.json({ ok: true, read_at: markAsUnread ? null : nowIso });
}
