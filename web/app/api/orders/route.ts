import type { NextRequest } from 'next/server';
import { saveOrder } from '@/lib/orders/save';

export async function POST(request: NextRequest) {
  return saveOrder(request, null);
}
