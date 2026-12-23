import { NextRequest, NextResponse } from 'next/server';
import { apiError } from '@/lib/api/response';
import {
  CONSENT_REQUIRED_ERROR,
  EMAIL_FORMAT_ERROR,
  isValidEmailAddress,
  normalizeEmail,
} from '@/lib/email/newsletter-validation';
import { sendNewsletterConfirmEmail, upsertPendingSubscriber } from '@/lib/email/newsletter';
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

  const rawEmail =
    typeof body === 'object' && body !== null && 'email' in body && typeof (body as { email?: unknown }).email === 'string'
      ? (body as { email: string }).email
      : '';
  const consent =
    typeof body === 'object' && body !== null && 'consent' in body && (body as { consent?: unknown }).consent === true;
  const locale =
    typeof body === 'object' && body !== null && 'locale' in body && typeof (body as { locale?: unknown }).locale === 'string'
      ? (body as { locale: string }).locale.trim().slice(0, 16) || null
      : null;

  if (!isValidEmailAddress(rawEmail)) {
    return apiError(400, 'invalid_email', EMAIL_FORMAT_ERROR);
  }
  if (!consent) {
    return apiError(400, 'consent_required', CONSENT_REQUIRED_ERROR);
  }

  const rl = await checkSharedRateLimit(`newsletter_subscribe:${getClientIp(req)}`, 6);
  if (!rl.allowed) {
    return apiError(429, 'rate_limited', 'Too many attempts. Please wait a minute and try sending again.');
  }

  const email = normalizeEmail(rawEmail);
  let result;
  try {
    result = await sendNewsletterConfirmEmail({ to: email });
  } catch {
    return apiError(
      500,
      'newsletter_misconfigured',
      'Newsletter signing is not configured on this server.',
    );
  }

  if (!result.sent) {
    if (result.skipped) {
      return apiError(
        503,
        'email_not_configured',
        'Could not send the confirmation email because email delivery is not configured on this server yet. You can try again later.',
      );
    }
    return apiError(
      502,
      'send_failed',
      'We could not send the confirmation email right now. Please try sending again.',
    );
  }

  const saved = await upsertPendingSubscriber(email, locale);
  if (!saved.ok) {
    return apiError(
      500,
      'subscribe_failed',
      'Could not save your subscription right now. Please try again.',
    );
  }

  return NextResponse.json({
    ok: true,
    status: 'pending_confirmation',
    email,
  });
}
