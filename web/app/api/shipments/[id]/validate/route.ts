import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createWriteClient } from '@/lib/supabase/write';
import { requireCompanyAuth } from '@/lib/auth/tenancy';
import { triggerWorkerValidateShipment } from '@/lib/worker/client';
import { apiError } from '@/lib/api/response';

const UuidSchema = z.string().uuid();

export const maxDuration = 60;

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return auth.response;

  const { id: shipmentId } = await context.params;
  if (!UuidSchema.safeParse(shipmentId).success) {
    return apiError(400, 'invalid_id', 'Invalid shipment ID.');
  }

  const { activeCompany } = auth.ctx;
  const supabase = await createClient();
  const db = await createWriteClient(supabase);

  const { data: shipment } = await supabase
    .from('shipments')
    .select('id')
    .eq('company_id', activeCompany.id)
    .eq('id', shipmentId)
    .maybeSingle();

  if (!shipment) {
    return apiError(404, 'not_found', 'Shipment not found.');
  }

  if (auth.ctx.isDemoMode) {
    const { data: openFindings } = await supabase
      .from('discrepancies')
      .select('severity, status')
      .eq('company_id', activeCompany.id)
      .eq('shipment_id', shipmentId)
      .eq('status', 'open');

    const rows = openFindings ?? [];
    const errors = rows.filter((f) => f.severity === 'error').length;
    const warnings = rows.filter((f) => f.severity === 'warning').length;
    const infos = rows.filter((f) => f.severity === 'info').length;
    const nextStatus = errors === 0 && warnings === 0 ? 'ready_to_ship' : 'in_progress';

    await db
      .from('shipments')
      .update({ status: nextStatus })
      .eq('company_id', activeCompany.id)
      .eq('id', shipmentId);

    return NextResponse.json({
      errors,
      warnings,
      infos,
      shipment_status: nextStatus,
    });
  }

  const result = await triggerWorkerValidateShipment(shipmentId, activeCompany.id);
  if (!result) {
    return apiError(
      502,
      'worker_unreachable',
      'Could not reach the validation worker. Please try again.'
    );
  }

  return NextResponse.json(result);
}
