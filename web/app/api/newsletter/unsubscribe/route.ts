import { NextRequest, NextResponse } from 'next/server';
import { apiError } from '@/lib/api/response';
import {
  EMAIL_FORMAT_ERROR,
  isValidEmailAddress,
  normalizeEmail,
} from '@/lib/email/newsletter-validation';
import { unsubscribeNewsletterSubscriber, verifyNewsletterToken } from '@/lib/email/newsletter';
import { checkSharedRateLimit } from '@/lib/security/rate-limit';

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim() || 'unknown';
  return req.headers.get('x-real-ip')?.trim() || 'unknown';
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError(400, 'invalid_json', 'Please submit a valid request.');
  }

  const token =
    typeof body === 'object' && body !== null && 'token' in body && typeof (body as { token?: unknown }).token === 'string'
      ? (body as { token: string }).token.trim()
      : '';
  const rawEmail =
    typeof body === 'object' && body !== null && 'email' in body && typeof (body as { email?: unknown }).email === 'string'
      ? (body as { email: string }).email
      : '';

  const rl = await checkSharedRateLimit(`newsletter_unsub:${getClientIp(req)}`, 10);
  if (!rl.allowed) {
    return apiError(429, 'rate_limited', 'Too many requests. Please wait a minute and try again.');
  }

  if (token) {
    let verified;
    try {
      verified = verifyNewsletterToken(token, 'unsubscribe');
    } catch {
      return apiError(500, 'newsletter_misconfigured', 'Newsletter signing is not configured on this server.');
    }
    if (!verified.valid) {
      return apiError(400, 'invalid_token', 'This unsubscribe link is invalid. Enter your email address below instead.');
    }
    const saved = await unsubscribeNewsletterSubscriber(verified.email);
    if (!saved.ok) {
      return apiError(500, 'unsubscribe_failed', 'Could not process unsubscribe right now. Please try again.');
    }
    return NextResponse.json({ ok: true, unsubscribed: true, email: verified.email });
  }

  if (!isValidEmailAddress(rawEmail)) {
    return apiError(400, 'invalid_email', EMAIL_FORMAT_ERROR);
  }

  const email = normalizeEmail(rawEmail);
  const saved = await unsubscribeNewsletterSubscriber(email);
  if (!saved.ok) {
    return apiError(500, 'unsubscribe_failed', 'Could not process unsubscribe right now. Please try again.');
  }

  return NextResponse.json({
    ok: true,
    unsubscribed: true,
    email,
  });
}
