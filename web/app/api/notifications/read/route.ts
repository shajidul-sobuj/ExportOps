import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { requireCompanyAuth } from '@/lib/auth/tenancy';
import { apiError } from '@/lib/api/response';

const ReadSchema = z.object({
  alert_id: z.string().uuid().optional(),
  all: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }

  const parsed = ReadSchema.safeParse(body);
  if (!parsed.success || (!parsed.data.alert_id && !parsed.data.all)) {
    return apiError(400, 'validation_error', 'Specify alert_id or all=true.');
  }

  const { activeCompany } = auth.ctx;
  const supabase = await createClient();
  const nowIso = new Date().toISOString();

  if (parsed.data.all) {
    await supabase
      .from('alerts')
      .update({ read_at: nowIso })
      .eq('company_id', activeCompany.id)
      .is('read_at', null);
  } else if (parsed.data.alert_id) {
    await supabase
      .from('alerts')
      .update({ read_at: nowIso })
      .eq('company_id', activeCompany.id)
      .eq('id', parsed.data.alert_id);
  }

  return NextResponse.json({ ok: true });
}
