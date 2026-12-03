import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { requireCompanyAuth } from '@/lib/auth/tenancy';
import { apiError } from '@/lib/api/response';
import { sanitizeSearchQuery } from '@/lib/search';

export async function GET(request: NextRequest) {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return auth.response;

  const rawQ = request.nextUrl.searchParams.get('q') ?? '';
  const q = sanitizeSearchQuery(rawQ);
  if (q.length < 1) {
    return NextResponse.json({
      results: { shipments: [], lcs: [], bonds: [] },
    });
  }

  const companyId = auth.ctx.activeCompany.id;
  const supabase = await createClient();
  const pattern = `%${q}%`;

  const [shipRes, lcRes, bondRes] = await Promise.all([
    supabase
      .from('shipments')
      .select('id, reference, buyer_name, status')
      .eq('company_id', companyId)
      .or(`reference.ilike.${pattern},buyer_name.ilike.${pattern}`)
      .order('created_at', { ascending: false })
      .limit(6),
    supabase
      .from('lcs')
      .select('id, lc_number, applicant_name, status')
      .eq('company_id', companyId)
      .or(`lc_number.ilike.${pattern},applicant_name.ilike.${pattern}`)
      .order('created_at', { ascending: false })
      .limit(6),
    supabase
      .from('bond_entries')
      .select('id, reference_no, kind, issuer, status')
      .eq('company_id', companyId)
      .or(`reference_no.ilike.${pattern},issuer.ilike.${pattern}`)
      .order('created_at', { ascending: false })
      .limit(6),
  ]);

  if (shipRes.error || lcRes.error || bondRes.error) {
    return apiError(500, 'search_failed', 'Could not search workspace records.');
  }

  return NextResponse.json({
    results: {
      shipments: shipRes.data ?? [],
      lcs: lcRes.data ?? [],
      bonds: bondRes.data ?? [],
    },
  });
}
