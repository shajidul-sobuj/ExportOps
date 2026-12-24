import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { apiError } from '@/lib/api/response';
import { saveOrder } from '@/lib/orders/save';

export async function PUT(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) return apiError(400, 'invalid_id', 'Invalid order ID.');
  return saveOrder(request, id);
}
