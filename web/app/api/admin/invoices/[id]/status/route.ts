import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthContext } from '@/lib/auth/tenancy';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiError } from '@/lib/api/response';
import { emitWorkspaceNotification } from '@/lib/alerts/emit';
import { readJsonBody } from '@/lib/api/read-json';

const UuidSchema = z.string().uuid();

const InvoiceStatusSchema = z.object({
  status: z.enum(['pending', 'paid', 'cancelled']),
  auto_upgrade: z.boolean().optional().default(true),
  extend_days: z.number().int().min(1).max(365).optional().default(30),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) return apiError(401, 'unauthenticated', 'Please sign in.');
  if (!ctx.isPlatformAdmin) return apiError(403, 'forbidden', 'Admin access required.');

  const { id } = await context.params;
  if (!UuidSchema.safeParse(id).success) {
    return apiError(400, 'invalid_id', 'Invalid invoice ID.');
  }

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Invalid JSON body.');
  }

  const parsed = InvoiceStatusSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid status.');
  }

  const admin = createAdminClient();
  const { data: invoice } = await admin
    .from('billing_invoices')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (!invoice) {
    return apiError(404, 'not_found', 'Invoice not found.');
  }

  if (parsed.data.status === 'paid') {
    const normalizedRef =
      typeof invoice.payment_reference === 'string'
        ? invoice.payment_reference.trim().toLowerCase()
        : '';
    const paymentMethod =
      typeof invoice.payment_method === 'string' ? invoice.payment_method.trim() : '';

    if (normalizedRef && paymentMethod) {
      const escapedRef = normalizedRef.replace(/[\\%_]/g, '\\$&');
      const { data: paidMatches, error: dupErr } = await admin
        .from('billing_invoices')
        .select('id, invoice_number, payment_reference')
        .eq('status', 'paid')
        .eq('payment_method', paymentMethod)
        .neq('id', id)
        .not('payment_reference', 'is', null)
        .ilike('payment_reference', `%${escapedRef}%`);

      if (dupErr) {
        return apiError(
          500,
          'invoice_check_failed',
          'Could not verify payment reference uniqueness.'
        );
      }

      const duplicate = (paidMatches ?? []).find(
        (row) =>
          typeof row.payment_reference === 'string' &&
          row.payment_reference.trim().toLowerCase() === normalizedRef
      );
      if (duplicate) {
        return apiError(
          409,
          'duplicate_payment_reference',
          `Payment reference "${String(invoice.payment_reference).trim()}" is already used on paid invoice ${String(duplicate.invoice_number ?? duplicate.id)}.`
        );
      }
    }
  }

  const nowIso = new Date().toISOString();
  const invoicePatch: Record<string, unknown> = {
    status: parsed.data.status,
    paid_at: parsed.data.status === 'paid' ? nowIso : null,
  };

  const { data: updatedInvoice, error: invErr } = await admin
    .from('billing_invoices')
    .update(invoicePatch)
    .eq('id', id)
    .select('*')
    .single();

  if (invErr || !updatedInvoice) {
    if ((invErr as { code?: string } | null)?.code === '23505') {
      return apiError(
        409,
        'duplicate_payment_reference',
        'Another paid invoice already uses this payment reference.'
      );
    }
    return apiError(500, 'invoice_update_failed', 'Could not update invoice status.');
  }

  let upgradedCompany: Record<string, unknown> | null = null;
  if (
    parsed.data.status === 'paid' &&
    invoice.status !== 'paid' &&
    parsed.data.auto_upgrade
  ) {
    const { data: company } = await admin
      .from('companies')
      .select('id, plan, plan_expires_at')
      .eq('id', invoice.company_id)
      .maybeSingle();

    if (company) {
      const baseMs = Math.max(
        Date.now(),
        company.plan_expires_at ? Date.parse(String(company.plan_expires_at)) : Date.now()
      );
      const nextExpiry = new Date(baseMs + parsed.data.extend_days * 86_400_000).toISOString();
      const { data: updatedCo, error: compUpdErr } = await admin
        .from('companies')
        .update({ plan: invoice.plan, plan_expires_at: nextExpiry })
        .eq('id', invoice.company_id)
        .select('*')
        .single();
      if (compUpdErr) {
        return apiError(500, 'company_upgrade_failed', 'Invoice marked paid but company upgrade failed.');
      }
      upgradedCompany = (updatedCo as Record<string, unknown> | null) ?? null;
    }
  }

  await admin.from('audit_log').insert({
    company_id: invoice.company_id,
    user_id: ctx.user.id,
    action: parsed.data.status === 'paid' ? 'admin.invoice_paid' : 'admin.invoice_status',
    entity: 'billing_invoice',
    entity_id: id,
    before: { status: invoice.status },
    after: {
      status: parsed.data.status,
      invoice_number: invoice.invoice_number,
      upgraded_plan: upgradedCompany ? invoice.plan : null,
    },
  });

  await emitWorkspaceNotification({
    companyId: String(invoice.company_id),
    kind: 'billing_update',
    severity: 'info',
    message:
      parsed.data.status === 'paid'
        ? `Invoice ${invoice.invoice_number} marked PAID — plan upgraded to ${String(invoice.plan).toUpperCase()}.`
        : `Invoice ${invoice.invoice_number} status changed to ${parsed.data.status}.`,
    client: admin,
  });

  return NextResponse.json({
    invoice: updatedInvoice,
    company: upgradedCompany,
  });
}
