import { redirect } from 'next/navigation';
import PaymentsClient from '@/components/workspace/PaymentsClient';
import { getAuthContext } from '@/lib/auth/tenancy';
import { canManageMembers } from '@/lib/auth/roles';
import { todayDhakaIso } from '@/lib/format';
import type { SubmissionRow, SubmissionStatus } from '@/lib/payments/submission';
import { createClient } from '@/lib/supabase/server';

export default async function PaymentsPage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect('/login');
  if (!ctx.activeCompany) redirect(ctx.isPlatformAdmin ? '/admin' : '/onboarding');

  const supabase = await createClient();
  const companyId = ctx.activeCompany.id;
  const [submissions, payments, shipments] = await Promise.all([
    supabase.from('submissions').select('*').eq('company_id', companyId).order('created_at', { ascending: false }),
    supabase.from('payments').select('id, submission_id, received_on, amount, bank_charges, note').eq('company_id', companyId).order('received_on', { ascending: true }),
    supabase.from('shipments').select('id, reference, buyer_name, lc_id').eq('company_id', companyId).order('created_at', { ascending: false }),
  ]);
  // Totals built from a partial read would be wrong, so let the error page say so.
  const failed = submissions.error ?? payments.error ?? shipments.error;
  if (failed) throw new Error('Could not load payments', { cause: failed });

  const shipById = new Map((shipments.data ?? []).map((s) => [String(s.id), s]));
  const rows: SubmissionRow[] = (submissions.data ?? []).map((s) => ({
    id: String(s.id),
    shipment_id: String(s.shipment_id),
    reference: String(shipById.get(String(s.shipment_id))?.reference ?? '—'),
    buyer_name: (shipById.get(String(s.shipment_id))?.buyer_name as string | null) ?? null,
    bank_name: s.bank_name ?? null,
    status: s.status as SubmissionStatus,
    exp_number: s.exp_number ?? null,
    bank_reference: s.bank_reference ?? null,
    currency: String(s.currency),
    invoice_amount: Number(s.invoice_amount),
    present_by: s.present_by ?? null,
    sent_on: s.sent_on ?? null,
    discrepancy_reason: s.discrepancy_reason ?? null,
    accepted_on: s.accepted_on ?? null,
    payment_due: s.payment_due ?? null,
    override_reason: s.override_reason ?? null,
    payments: (payments.data ?? [])
      .filter((p) => p.submission_id === s.id)
      .map((p) => ({
        id: String(p.id),
        received_on: String(p.received_on),
        amount: Number(p.amount),
        bank_charges: Number(p.bank_charges),
        note: p.note ?? null,
      })),
  }));
  const tracked = new Set(rows.map((r) => r.shipment_id));

  return (
    <PaymentsClient
      rows={rows}
      today={todayDhakaIso()}
      canOverride={canManageMembers(ctx.role)}
      untracked={(shipments.data ?? [])
        .filter((s) => !tracked.has(String(s.id)))
        .map((s) => ({ id: String(s.id), reference: String(s.reference), hasLc: Boolean(s.lc_id) }))}
    />
  );
}
