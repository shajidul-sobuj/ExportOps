import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/ui';
import SettingsNav from '@/components/workspace/SettingsNav';
import AuditLogClient from '@/components/workspace/AuditLogClient';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import { getTranslator } from '@/lib/i18n/server';
import { resolveAuditActors } from '@/lib/audit/actors';
import {
  AUDIT_DEFAULT_LIMIT,
  encodeAuditCursor,
  mapAuditRows,
  type AuditLogRowRaw,
} from '@/lib/audit/query';

export const dynamic = 'force-dynamic';

export default async function SettingsAuditLogPage() {
  const ctx = await getAuthContext();
  if (!ctx) {
    redirect('/login?next=/settings/audit-log');
  }
  if (!ctx.activeCompany || !ctx.role) {
    redirect(ctx.isPlatformAdmin ? '/admin' : '/onboarding');
  }
  if (ctx.role !== 'owner' && ctx.role !== 'admin') {
    redirect('/settings');
  }

  const supabase = await createClient();
  const { t, locale } = await getTranslator();

  const { data } = await supabase
    .from('audit_log')
    .select('id, company_id, user_id, action, entity, entity_id, after, created_at')
    .eq('company_id', ctx.activeCompany.id)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(AUDIT_DEFAULT_LIMIT + 1);

  const rawRows = (data ?? []) as AuditLogRowRaw[];
  const hasMore = rawRows.length > AUDIT_DEFAULT_LIMIT;
  const pageRows = hasMore ? rawRows.slice(0, AUDIT_DEFAULT_LIMIT) : rawRows;

  const userIds = pageRows
    .map((r) => (r.user_id ? String(r.user_id) : ''))
    .filter(Boolean);

  const actors = await resolveAuditActors({
    supabase,
    companyId: ctx.activeCompany.id,
    userIds,
    currentUser: { id: ctx.user.id, email: ctx.user.email },
    isDemoMode: ctx.isDemoMode,
  });

  const initialItems = mapAuditRows(pageRows, actors, locale);

  const lastRow = pageRows[pageRows.length - 1];
  const initialNextCursor =
    hasMore && lastRow
      ? encodeAuditCursor({
          created_at: String(lastRow.created_at),
          id: String(lastRow.id),
        })
      : null;

  return (
    <div className="space-y-6">
      <PageHeader title={t('audit.title')} description={t('audit.desc')} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[200px_minmax(0,1fr)]">
        <SettingsNav canManageData={true} />
        <div className="min-w-0">
          <AuditLogClient
            initialItems={initialItems}
            initialNextCursor={initialNextCursor}
            initialHasMore={hasMore}
          />
        </div>
      </div>
    </div>
  );
}
