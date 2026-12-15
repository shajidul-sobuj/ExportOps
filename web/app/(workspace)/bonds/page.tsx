import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import BondsClient, {
  type BondRowItem,
  type LcRowItem,
} from '@/components/workspace/BondsClient';

export default async function BondsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[]; use?: string | string[] }>;
}) {
  const { tab, use } = await searchParams;
  const ctx = await getAuthContext();
  if (!ctx) {
    redirect('/login');
  }
  if (!ctx.activeCompany) {
    redirect(ctx.isPlatformAdmin ? '/admin' : '/onboarding');
  }

  const supabase = await createClient();
  const companyId = ctx.activeCompany.id;

  const [{ data: lcRows }, { data: lcBalances }, { data: bondRows }, { data: bondBalances }, { data: shipments }] =
    await Promise.all([
      supabase
        .from('lcs')
        .select('id, lc_number, applicant_name, currency, amount, tol_plus, expiry_date, latest_shipment_date, status')
        .eq('company_id', companyId)
        .order('expiry_date', { ascending: true }),
      supabase.from('lc_balances').select('*').eq('company_id', companyId),
      supabase
        .from('bond_entries')
        .select('id, kind, reference_no, issuer, allowed_qty, unit, expiry_date, status')
        .eq('company_id', companyId)
        .order('expiry_date', { ascending: true }),
      supabase.from('bond_balances').select('*').eq('company_id', companyId),
      supabase
        .from('shipments')
        .select('id, reference')
        .eq('company_id', companyId)
        .order('created_at', { ascending: false })
        .limit(50),
    ]);

  const lcBalMap = new Map(
    (lcBalances ?? []).map((b) => [String(b.lc_id), b as Record<string, unknown>])
  );
  const bondBalMap = new Map(
    (bondBalances ?? []).map((b) => [String(b.bond_entry_id), b as Record<string, unknown>])
  );

  const lcs: LcRowItem[] = (lcRows ?? []).map((l) => {
    const bal = lcBalMap.get(String(l.id));
    const amount = Number(l.amount ?? 0);
    const tolPlus = Number(l.tol_plus ?? 0);
    const used = Number(bal?.used ?? 0);
    return {
      id: String(l.id),
      lc_number: String(l.lc_number),
      applicant_name: (l.applicant_name as string | null) ?? null,
      currency: (l.currency as string | null) ?? null,
      amount,
      tol_plus: tolPlus,
      used,
      remaining: Number(bal?.remaining ?? amount - used),
      remaining_with_tolerance: Number(
        bal?.remaining_with_tolerance ?? amount * (1 + tolPlus / 100) - used
      ),
      expiry_date: (l.expiry_date as string | null) ?? null,
      latest_shipment_date: (l.latest_shipment_date as string | null) ?? null,
      status: String(l.status ?? 'open'),
    };
  });

  const bonds: BondRowItem[] = (bondRows ?? []).map((b) => {
    const bal = bondBalMap.get(String(b.id));
    const allowed = Number(b.allowed_qty ?? 0);
    const used = Number(bal?.used ?? 0);
    return {
      id: String(b.id),
      kind: b.kind as BondRowItem['kind'],
      reference_no: String(b.reference_no),
      issuer: (b.issuer as string | null) ?? null,
      allowed_qty: allowed,
      unit: String(b.unit ?? 'KG'),
      used,
      remaining: Number(bal?.remaining ?? allowed - used),
      expiry_date: (b.expiry_date as string | null) ?? null,
      status: String(b.status ?? 'open'),
    };
  });

  return (
    <BondsClient
      lcs={lcs}
      bonds={bonds}
      shipments={(shipments ?? []).map((s) => ({ id: String(s.id), reference: String(s.reference) }))}
      initialTab={tab === 'bonds' || typeof use === 'string' ? 'bonds' : 'lcs'}
      initialUseId={typeof use === 'string' ? use : null}
    />
  );
}
