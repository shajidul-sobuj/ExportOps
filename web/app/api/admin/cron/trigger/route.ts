import { NextResponse, type NextRequest } from 'next/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import { GET as runDailyCron } from '@/app/api/cron/daily/route';
import { apiError } from '@/lib/api/response';

export async function POST(request: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx) return apiError(401, 'unauthenticated', 'Please sign in.');
  if (!ctx.isPlatformAdmin) return apiError(403, 'forbidden', 'Admin access required.');

  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) {
    return apiError(
      503,
      'cron_secret_missing',
      'CRON_SECRET is not configured in environment variables.'
    );
  }

  const cronReq = new Request(new URL('/api/cron/daily', request.url), {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${cronSecret}`,
    },
  });

  const cronResp = await runDailyCron(cronReq as unknown as NextRequest);
  const body = (await cronResp.json().catch(() => ({}))) as Record<string, unknown>;
  return NextResponse.json(body, { status: cronResp.status });
}
