import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createWriteClient } from '@/lib/supabase/write';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { enforceRateLimit, RATE_LIMIT_MUTATION } from '@/lib/security/rate-limit';
import { getPlanExpiredError, getPlanLimits, isPlanExpired } from '@/lib/plans';
import { getMonthlyUsage, incrementShipmentsCreated } from '@/lib/usage';
import { apiError } from '@/lib/api/response';
import { SHIPMENT_STATUSES, type ShipmentStatus } from '@/lib/documents/constants';
import { emitWorkspaceNotification } from '@/lib/alerts/emit';
import { exportDemoOverlay } from '@/lib/auth/demo-client';
import { attachDemoOverlayCookie } from '@/lib/auth/demo-state';
import { readJsonBody } from '@/lib/api/read-json';

const CreateShipmentSchema = z.object({
  reference: z
    .string()
    .trim()
    .min(1, 'Shipment reference is required.')
    .max(80, 'Shipment reference is too long.'),
  buyer_name: z.string().trim().max(160).nullable().optional(),
  po_numbers: z.array(z.string().trim().min(1).max(60)).default([]),
  lc_id: z.string().uuid().nullable().optional(),
  port_of_loading: z.string().trim().max(120).nullable().optional(),
  port_of_discharge: z.string().trim().max(120).nullable().optional(),
  planned_ship_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Planned ship date must be YYYY-MM-DD.')
    .nullable()
    .optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export async function GET(request: NextRequest) {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return auth.response;

  const { activeCompany } = auth.ctx;
  const url = new URL(request.url);
  const search = (url.searchParams.get('q') ?? '').trim().toLowerCase();
  const status = (url.searchParams.get('status') ?? '').trim();

  const supabase = await createClient();
  let query = supabase
    .from('shipments')
    .select(
      'id, reference, buyer_name, po_numbers, lc_id, status, port_of_loading, port_of_discharge, planned_ship_date, notes, created_at, updated_at, lcs ( id, lc_number ), documents ( id, doc_type, status )'
    )
    .eq('company_id', activeCompany.id)
    .order('created_at', { ascending: false })
    .limit(100);

  if (status) {
    if (!SHIPMENT_STATUSES.includes(status as ShipmentStatus)) {
      return apiError(400, 'invalid_status', 'Invalid shipment status filter.');
    }
    query = query.eq('status', status);
  }

  const { data, error } = await query;
  if (error) {
    return apiError(500, 'shipments_fetch_failed', 'Could not load shipments.');
  }

  const rows = (data ?? []).filter((row) => {
    if (!search) return true;
    const ref = String(row.reference ?? '').toLowerCase();
    const buyer = String(row.buyer_name ?? '').toLowerCase();
    const pos = Array.isArray(row.po_numbers)
      ? row.po_numbers.map((p) => String(p).toLowerCase()).join(' ')
      : '';
    return ref.includes(search) || buyer.includes(search) || pos.includes(search);
  });

  return NextResponse.json({ shipments: rows });
}

export async function POST(request: NextRequest) {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return auth.response;

  const { user, activeCompany } = auth.ctx;
  const limited = await enforceRateLimit(user.id, 'shipments_create', RATE_LIMIT_MUTATION);
  if (limited) return limited;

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

  const parsed = CreateShipmentSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid input.');
  }

  const usage = await getMonthlyUsage(activeCompany.id);
  const limit = getPlanLimits(activeCompany.plan).shipmentsPerMonth;
  if (usage.shipments_created >= limit) {
    return apiError(
      403,
      'plan_limit',
      `You've reached this month's limit on your ${activeCompany.plan} plan. Request an upgrade to continue.`
    );
  }

  const supabase = await createClient();

  const db = await createWriteClient(supabase);

  // Verify linked LC belongs to this company if provided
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

  const { data: shipment, error: insertErr } = await db
    .from('shipments')
    .insert({
      company_id: activeCompany.id,
      reference: parsed.data.reference,
      buyer_name: parsed.data.buyer_name ?? null,
      po_numbers: parsed.data.po_numbers,
      lc_id: parsed.data.lc_id ?? null,
      port_of_loading: parsed.data.port_of_loading ?? null,
      port_of_discharge: parsed.data.port_of_discharge ?? null,
      planned_ship_date: parsed.data.planned_ship_date ?? null,
      notes: parsed.data.notes ?? null,
      created_by: user.id,
    })
    .select('*')
    .single();

  if (insertErr) {
    if (insertErr.code === '23505') {
      return apiError(409, 'duplicate_reference', 'A shipment with this reference already exists.');
    }
    return apiError(500, 'shipment_create_failed', 'Could not create shipment.');
  }

  await incrementShipmentsCreated(activeCompany.id);
  await writeAuditLog({
    companyId: activeCompany.id,
    userId: user.id,
    action: 'shipment.create',
    entity: 'shipment',
    entityId: String(shipment.id),
    after: { reference: shipment.reference, buyer_name: shipment.buyer_name },
  });

  await emitWorkspaceNotification({
    companyId: activeCompany.id,
    kind: 'shipment_created',
    severity: 'info',
    shipmentId: String(shipment.id),
    message: `New shipment ${shipment.reference}${shipment.buyer_name ? ` for ${shipment.buyer_name}` : ''} created.`,
    client: db,
  });

  const response = NextResponse.json({ shipment }, { status: 201 });
  return attachDemoOverlayCookie(response, exportDemoOverlay(supabase));
}
