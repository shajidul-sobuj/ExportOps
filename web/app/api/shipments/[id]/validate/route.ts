import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { requireCompanyAuth } from '@/lib/auth/tenancy';
import { recheckShipment } from '@/lib/shipments/revalidate';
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

  const { data: shipment } = await supabase
    .from('shipments')
    .select('id')
    .eq('company_id', activeCompany.id)
    .eq('id', shipmentId)
    .maybeSingle();

  if (!shipment) {
    return apiError(404, 'not_found', 'Shipment not found.');
  }

  const result = await recheckShipment(supabase, auth.ctx, shipmentId);
  if (!result) {
    return apiError(
      502,
      'worker_unreachable',
      'Could not reach the validation worker. Please try again.'
    );
  }

  return NextResponse.json(result);
}
