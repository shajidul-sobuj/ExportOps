import type { createClient } from '@/lib/supabase/server';
import type { LcTerms } from '@/lib/orders/build-docs';

type SessionClient = Awaited<ReturnType<typeof createClient>>;

/** LC terms for generated documents. The goods description lives in the confirmed LC extraction. */
export async function loadLcTerms(
  supabase: SessionClient,
  companyId: string,
  lcId: string
): Promise<(LcTerms & { currency: string | null }) | null> {
  const { data: lc } = await supabase.from('lcs').select('*').eq('company_id', companyId).eq('id', lcId).maybeSingle();
  if (!lc) return null;
  let goods: string | null = null;
  if (lc.document_id) {
    const { data: ext } = await supabase
      .from('extractions')
      .select('reviewed_json')
      .eq('company_id', companyId)
      .eq('document_id', lc.document_id)
      .eq('is_current', true)
      .maybeSingle();
    goods = ((ext?.reviewed_json as Record<string, unknown> | null)?.goods_description as string | null) ?? null;
  }
  return {
    lc_number: String(lc.lc_number),
    issue_date: lc.issue_date ?? null,
    applicant_name: lc.applicant_name ?? null,
    beneficiary_name: lc.beneficiary_name ?? null,
    goods_description: goods,
    incoterm: lc.incoterm ?? null,
    port_of_loading: lc.port_of_loading ?? null,
    port_of_discharge: lc.port_of_discharge ?? null,
    currency: lc.currency ?? null,
  };
}
