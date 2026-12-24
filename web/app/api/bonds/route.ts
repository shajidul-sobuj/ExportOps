import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createWriteClient } from '@/lib/supabase/write';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { getPlanExpiredError, isPlanExpired } from '@/lib/plans';
import { apiError } from '@/lib/api/response';
import { readJsonBody } from '@/lib/api/read-json';

const CreateBondSchema = z.object({
  kind: z.enum(['ud', 'back_to_back_lc', 'bond_licence']),
  reference_no: z.string().trim().min(1, 'Reference number is required.').max(120),
  issuer: z.string().trim().max(160).nullable().optional(),
  material_description: z.string().trim().max(500).nullable().optional(),
  allowed_qty: z.number().positive('Allowed quantity must be greater than zero.'),
  unit: z.string().trim().min(1).max(24).default('KG'),
  issue_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  expiry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  lc_id: z.string().uuid().nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export async function GET() {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return auth.response;

  const { activeCompany } = auth.ctx;
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('bond_balances')
    .select('*')
    .eq('company_id', activeCompany.id)
    .order('expiry_date', { ascending: true });

  if (error) {
    return apiError(500, 'bonds_fetch_failed', 'Could not load bond entries.');
  }

  return NextResponse.json({ bonds: data ?? [] });
}

export async function POST(request: NextRequest) {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return auth.response;

  const { user, activeCompany } = auth.ctx;
  if (isPlanExpired(activeCompany)) {
    const expiredErr = getPlanExpiredError(activeCompany.plan);
    return apiError(403, expiredErr.code, expiredErr.message);
  }

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }

  const parsed = CreateBondSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid bond entry.');
  }

  const supabase = await createClient();

  const db = await createWriteClient(supabase);

  if (parsed.data.lc_id) {
    const { data: lcRow } = await supabase
      .from('lcs')
      .select('id')
      .eq('company_id', activeCompany.id)
      .eq('id', parsed.data.lc_id)
      .maybeSingle();
    if (!lcRow) {
      return apiError(404, 'lc_not_found', 'Linked LC was not found in your company.');
    }
  }

  const { data: entry, error } = await db
    .from('bond_entries')
    .insert({
      company_id: activeCompany.id,
      kind: parsed.data.kind,
      reference_no: parsed.data.reference_no,
      issuer: parsed.data.issuer ?? null,
      material_description: parsed.data.material_description ?? null,
      allowed_qty: parsed.data.allowed_qty,
      unit: parsed.data.unit,
      issue_date: parsed.data.issue_date ?? null,
      expiry_date: parsed.data.expiry_date ?? null,
      lc_id: parsed.data.lc_id ?? null,
      notes: parsed.data.notes ?? null,
    })
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      return apiError(409, 'duplicate_bond', 'A bond entry with this kind and reference already exists.');
    }
    return apiError(500, 'bond_create_failed', 'Could not create bond entry.');
  }

  await writeAuditLog({
    companyId: activeCompany.id,
    userId: user.id,
    action: 'bond.create',
    entity: 'bond_entry',
    entityId: String(entry.id),
    after: { kind: entry.kind, reference_no: entry.reference_no, allowed_qty: entry.allowed_qty },
  });

  return NextResponse.json({ bond: entry }, { status: 201 });
}
