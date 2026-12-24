import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createWriteClient } from '@/lib/supabase/write';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { apiError } from '@/lib/api/response';
import { readJsonBody } from '@/lib/api/read-json';

const UuidSchema = z.string().uuid();

const UtilizationSchema = z.object({
  qty_used: z.number().positive('Quantity used must be greater than zero.'),
  used_on: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD.')
    .optional(),
  shipment_id: z.string().uuid().nullable().optional(),
  note: z.string().trim().max(500).nullable().optional(),
  override: z.boolean().optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return auth.response;

  const { id: bondEntryId } = await context.params;
  if (!UuidSchema.safeParse(bondEntryId).success) {
    return apiError(400, 'invalid_id', 'Invalid bond entry ID.');
  }

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }

  const parsed = UtilizationSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid input.');
  }

  const { user, activeCompany } = auth.ctx;
  const supabase = await createClient();
  const db = await createWriteClient(supabase);

  const { data: balance } = await supabase
    .from('bond_balances')
    .select('bond_entry_id, reference_no, allowed_qty, used, remaining, unit')
    .eq('company_id', activeCompany.id)
    .eq('bond_entry_id', bondEntryId)
    .maybeSingle();

  if (!balance) {
    return apiError(404, 'not_found', 'Bond entry not found.');
  }

  const remaining = Number(balance.remaining ?? 0);
  const overBy = Math.round((parsed.data.qty_used - remaining) * 1000) / 1000;

  if (overBy > 0 && !parsed.data.override) {
    return NextResponse.json(
      {
        error: {
          code: 'exceeds_balance',
          message: `This is ${overBy} ${balance.unit} above the remaining balance. Record anyway?`,
          over_by: overBy,
        },
        code: 'exceeds_balance',
        over_by: overBy,
      },
      { status: 409 }
    );
  }

  if (parsed.data.shipment_id) {
    const { data: shipRow } = await supabase
      .from('shipments')
      .select('id')
      .eq('company_id', activeCompany.id)
      .eq('id', parsed.data.shipment_id)
      .maybeSingle();
    if (!shipRow) {
      return apiError(404, 'shipment_not_found', 'Linked shipment was not found in your company.');
    }
  }

  const { data: util, error } = await db
    .from('bond_utilizations')
    .insert({
      company_id: activeCompany.id,
      bond_entry_id: bondEntryId,
      shipment_id: parsed.data.shipment_id ?? null,
      qty_used: parsed.data.qty_used,
      used_on: parsed.data.used_on ?? new Date().toISOString().slice(0, 10),
      note: parsed.data.note ?? null,
      created_by: user.id,
    })
    .select('*')
    .single();

  if (error || !util) {
    return apiError(500, 'utilization_create_failed', 'Could not record utilization.');
  }

  await writeAuditLog({
    companyId: activeCompany.id,
    userId: user.id,
    action: overBy > 0 ? 'bond.utilization_override' : 'bond.utilization_create',
    entity: 'bond_utilization',
    entityId: String(util.id),
    after: {
      bond_entry_id: bondEntryId,
      qty_used: parsed.data.qty_used,
      over_by: overBy > 0 ? overBy : 0,
      override: Boolean(parsed.data.override),
      note: parsed.data.note ?? null,
    },
  });

  return NextResponse.json({ utilization: util }, { status: 201 });
}
