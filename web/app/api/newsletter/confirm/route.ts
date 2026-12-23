import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { apiError } from '@/lib/api/response';
import { readJsonBody } from '@/lib/api/read-json';
import { confirmNewsletterSubscriber, verifyNewsletterToken } from '@/lib/email/newsletter';
import { checkSharedRateLimit } from '@/lib/security/rate-limit';

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim() || 'unknown';
  return req.headers.get('x-real-ip')?.trim() || 'unknown';
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await readJsonBody(req, 16 * 1024);
  } catch {
    return apiError(400, 'invalid_json', 'Please submit a valid request.');
  }

  const parsed = z.object({ token: z.string().trim().max(2048) }).safeParse(body);
  const token = parsed.success ? parsed.data.token : '';

  const rl = await checkSharedRateLimit(`newsletter_confirm:${getClientIp(req)}`, 10);
  if (!rl.allowed) {
    return apiError(429, 'rate_limited', 'Too many requests. Please wait a minute and try again.');
  }

  if (!token) {
    return apiError(400, 'invalid_token', 'This confirmation link is missing or invalid.');
  }

  let verified;
  try {
    verified = verifyNewsletterToken(token, 'confirm');
  } catch {
    return apiError(500, 'newsletter_misconfigured', 'Newsletter signing is not configured on this server.');
  }

  if (!verified.valid) {
    if (verified.reason === 'expired') {
      return apiError(
        400,
        'token_expired',
        'Double opt-in confirmation links expire after 48 hours. Enter your email in the footer on the home page to request a fresh confirmation email.',
      );
    }
    return apiError(400, 'invalid_token', 'This confirmation link is invalid.');
  }

  const saved = await confirmNewsletterSubscriber(verified.email, verified.issuedAt);
  if (!saved.ok) {
    if (
      saved.error === 'not_found' ||
      saved.error === 'not_pending' ||
      saved.error === 'token_revoked'
    ) {
      return apiError(
        400,
        'invalid_token',
        'This confirmation link is no longer valid. Enter your email in the footer on the home page to subscribe again.',
      );
    }
    return apiError(500, 'confirm_failed', 'Could not save your confirmation right now. Please try again.');
  }

  return NextResponse.json({
    ok: true,
    confirmed: true,
    email: verified.email,
  });
}
