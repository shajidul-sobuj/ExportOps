import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { requireCompanyAuth } from '@/lib/auth/tenancy';
import { apiError } from '@/lib/api/response';

export async function GET() {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return auth.response;

  const { activeCompany } = auth.ctx;
  const supabase = await createClient();

  const [{ data: alerts, error }, { count: unreadCount }] = await Promise.all([
    supabase
      .from('alerts')
      .select('*')
      .eq('company_id', activeCompany.id)
      .order('created_at', { ascending: false })
      .limit(20),
    supabase
      .from('alerts')
      .select('id', { count: 'exact', head: true })
      .eq('company_id', activeCompany.id)
      .is('read_at', null),
  ]);

  if (error) {
    return apiError(500, 'notifications_fetch_failed', 'Could not load notifications.');
  }

  return NextResponse.json({
    alerts: alerts ?? [],
    unread_count: unreadCount ?? 0,
  });
}
