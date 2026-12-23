import crypto from 'crypto';
import { hasDemoSessionCookie } from '@/lib/auth/demo';
import { escapeHtml, renderEmailLayout } from '@/lib/email/layout';
import { isValidEmailAddress, normalizeEmail } from '@/lib/email/newsletter-validation';
import type { EmailSendResult } from '@/lib/email/resend';
import { SITE_CONFIG } from '@/lib/site-config';
import { createAdminClient } from '@/lib/supabase/admin';

export type NewsletterTokenPurpose = 'confirm' | 'unsubscribe';

const CONFIRM_TTL_MS = 48 * 60 * 60 * 1000; // 48 hours

function getSigningSecret(): string {
  const configured =
    process.env.NEWSLETTER_SECRET?.trim() ||
    process.env.NEWSLETTER_TOKEN_SECRET?.trim();
  if (configured) return configured;

  if (process.env.NODE_ENV === 'production') {
    throw new Error('NEWSLETTER_SECRET must be set in production.');
  }

  return (
    process.env.CRON_SECRET?.trim() ||
    process.env.WORKER_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    'exportops-dev-newsletter-secret'
  );
}

interface TokenPayload {
  email: string;
  purpose: NewsletterTokenPurpose;
  iat?: number;
  exp: number | null;
}

export function createNewsletterToken(
  email: string,
  purpose: NewsletterTokenPurpose,
  nowMs: number = Date.now(),
): string {
  const payload: TokenPayload = {
    email: normalizeEmail(email),
    purpose,
    iat: nowMs,
    exp: purpose === 'confirm' ? nowMs + CONFIRM_TTL_MS : null,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyNewsletterToken(
  token: string,
  expectedPurpose: NewsletterTokenPurpose,
  nowMs: number = Date.now(),
): { valid: true; email: string; issuedAt: number | null } | { valid: false; reason: 'invalid' | 'expired' } {
  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false, reason: 'invalid' };
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return { valid: false, reason: 'invalid' };

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, reason: 'invalid' };
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as Partial<TokenPayload>;
    if (
      parsed.purpose !== expectedPurpose ||
      typeof parsed.email !== 'string' ||
      !isValidEmailAddress(parsed.email)
    ) {
      return { valid: false, reason: 'invalid' };
    }
    if (typeof parsed.exp === 'number' && parsed.exp < nowMs) {
      return { valid: false, reason: 'expired' };
    }
    const issuedAt =
      typeof parsed.iat === 'number' && Number.isFinite(parsed.iat)
        ? parsed.iat
        : typeof parsed.exp === 'number' && Number.isFinite(parsed.exp)
          ? parsed.exp - CONFIRM_TTL_MS
          : null;
    return { valid: true, email: normalizeEmail(parsed.email), issuedAt };
  } catch {
    return { valid: false, reason: 'invalid' };
  }
}

export function buildNewsletterConfirmEmail(params: { to: string; appUrl: string }) {
  const baseUrl = params.appUrl.replace(/\/+$/, '');
  const confirmToken = createNewsletterToken(params.to, 'confirm');
  const unsubToken = createNewsletterToken(params.to, 'unsubscribe');
  const confirmUrl = `${baseUrl}/newsletter/confirm?token=${encodeURIComponent(confirmToken)}`;
  const unsubscribeUrl = `${baseUrl}/newsletter/unsubscribe?token=${encodeURIComponent(unsubToken)}`;
  const senderName = SITE_CONFIG.legalName ?? 'ExportOps';
  const senderAddress = SITE_CONFIG.registeredAddress ?? 'Dhaka, Bangladesh';

  const subject = 'Confirm your ExportOps email subscription';
  const intro =
    'Please confirm that you want to receive monthly RMG compliance guides, rule R01–R28 updates, and ExportOps product notes.';
  const detail =
    'Your sign-up is not complete yet. Click the button below within 48 hours to finish subscribing. You can unsubscribe at any time.';
  const footer = `Sent by ${senderName}, ${senderAddress}. Did not request this? Ignore this email — nothing will be added. Unsubscribe anytime: ${unsubscribeUrl}`;

  const text = [
    intro,
    '',
    detail,
    '',
    `Confirm subscription: ${confirmUrl}`,
    '',
    footer,
  ].join('\n');

  const html = renderEmailLayout({
    locale: 'en',
    preheader: 'Click to confirm your monthly ExportOps compliance & product updates.',
    heading: 'Confirm your email subscription',
    bodyHtml: `<p style="margin:0 0 12px;">${escapeHtml(intro)}</p><p style="margin:0;color:#5b6b64;">${escapeHtml(detail)}</p>`,
    cta: { label: 'Confirm subscription', url: confirmUrl },
    footer,
  });

  return { subject, text, html, confirmUrl, unsubscribeUrl };
}

export async function sendNewsletterConfirmEmail(params: { to: string }): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim() || 'ExportOps <alerts@exportops.local>';
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() || 'http://localhost:3000';

  const { subject, text, html } = buildNewsletterConfirmEmail({ to: params.to, appUrl });

  if (!apiKey) {
    return { sent: false, skipped: true };
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [normalizeEmail(params.to)],
        subject,
        html,
        text,
      }),
    });

    if (!res.ok) {
      return { sent: false, error: `resend_status_${res.status}` };
    }
    return { sent: true };
  } catch {
    return { sent: false, error: 'resend_network_error' };
  }
}

export interface NewsletterPersistResult {
  ok: boolean;
  persisted: boolean;
  error?: string;
}

async function canPersistSubscribers(): Promise<boolean> {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  ) {
    return false;
  }
  if (await hasDemoSessionCookie()) {
    return false;
  }
  return true;
}

export async function upsertPendingSubscriber(
  email: string,
  locale?: string | null,
): Promise<NewsletterPersistResult> {
  if (!(await canPersistSubscribers())) {
    return { ok: true, persisted: false };
  }
  const normalized = normalizeEmail(email);
  const insertPayload: Record<string, unknown> = {
    email: normalized,
    status: 'pending',
    confirmed_at: null,
    unsubscribed_at: null,
  };
  if (locale) insertPayload.locale = locale;

  const reopenPayload: Record<string, unknown> = {
    status: 'pending',
    unsubscribed_at: null,
  };
  if (locale) reopenPayload.locale = locale;

  try {
    const admin = createAdminClient();
    const { error: insertErr } = await admin
      .from('newsletter_subscribers')
      .upsert(insertPayload, { onConflict: 'email', ignoreDuplicates: true });
    if (insertErr) {
      return { ok: false, persisted: false, error: insertErr.message };
    }

    const { error: updateErr } = await admin
      .from('newsletter_subscribers')
      .update(reopenPayload)
      .eq('email', normalized)
      .eq('status', 'unsubscribed');
    if (updateErr) {
      return { ok: false, persisted: false, error: updateErr.message };
    }

    return { ok: true, persisted: true };
  } catch (err) {
    return {
      ok: false,
      persisted: false,
      error: err instanceof Error ? err.message : 'db_error',
    };
  }
}

export async function confirmNewsletterSubscriber(
  email: string,
  tokenIssuedAtMs?: number | null,
): Promise<NewsletterPersistResult> {
  if (!(await canPersistSubscribers())) {
    return { ok: true, persisted: false };
  }
  const normalized = normalizeEmail(email);
  try {
    const admin = createAdminClient();
    const { data: existing, error: readErr } = await admin
      .from('newsletter_subscribers')
      .select('status, unsubscribed_at')
      .eq('email', normalized)
      .maybeSingle();

    if (readErr) {
      return { ok: false, persisted: false, error: readErr.message };
    }
    if (!existing) {
      return { ok: false, persisted: false, error: 'not_found' };
    }

    if (existing.unsubscribed_at) {
      const unsubMs = Date.parse(String(existing.unsubscribed_at));
      if (
        Number.isFinite(unsubMs) &&
        (typeof tokenIssuedAtMs !== 'number' || !Number.isFinite(tokenIssuedAtMs) || tokenIssuedAtMs < unsubMs)
      ) {
        return { ok: false, persisted: false, error: 'token_revoked' };
      }
    }

    if (existing.status !== 'pending') {
      return { ok: false, persisted: false, error: 'not_pending' };
    }

    const { data: updated, error } = await admin
      .from('newsletter_subscribers')
      .update({
        status: 'confirmed',
        confirmed_at: new Date().toISOString(),
        unsubscribed_at: null,
      })
      .eq('email', normalized)
      .eq('status', 'pending')
      .select('email');

    if (error) {
      return { ok: false, persisted: false, error: error.message };
    }
    if (!updated || updated.length === 0) {
      return { ok: false, persisted: false, error: 'not_pending' };
    }
    return { ok: true, persisted: true };
  } catch (err) {
    return {
      ok: false,
      persisted: false,
      error: err instanceof Error ? err.message : 'db_error',
    };
  }
}

export async function unsubscribeNewsletterSubscriber(
  email: string,
): Promise<NewsletterPersistResult> {
  if (!(await canPersistSubscribers())) {
    return { ok: true, persisted: false };
  }
  const normalized = normalizeEmail(email);
  try {
    const { error } = await createAdminClient()
      .from('newsletter_subscribers')
      .update({
        status: 'unsubscribed',
        unsubscribed_at: new Date().toISOString(),
      })
      .eq('email', normalized);
    if (error) {
      return { ok: false, persisted: false, error: error.message };
    }
    return { ok: true, persisted: true };
  } catch (err) {
    return {
      ok: false,
      persisted: false,
      error: err instanceof Error ? err.message : 'db_error',
    };
  }
}
