import type { DigestAlertItem } from '@/lib/email/resend';

export interface WhatsAppSendResult {
  sent: boolean;
  skipped?: boolean;
  error?: string;
}

/**
 * Normalize Bangladesh local (01XXXXXXXXX) or international phone numbers to digits-only E.164.
 */
export function normalizeWhatsAppNumber(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let digits = raw.replace(/[^\d]/g, '');
  if (!digits) return null;
  // Convert Bangladesh local mobile numbers like 017XXXXXXXX -> 88017XXXXXXXX
  if (digits.length === 11 && digits.startsWith('01')) {
    digits = `88${digits}`;
  }
  if (digits.length < 10 || digits.length > 15) {
    return null;
  }
  return digits;
}

export function buildWhatsAppDigestText(params: {
  companyName: string;
  alerts: DigestAlertItem[];
  appUrl: string;
  locale?: 'en' | 'bn';
}): string {
  const isBn = params.locale === 'bn';
  const baseUrl = params.appUrl.replace(/\/+$/, '');
  const errors = params.alerts.filter((a) => a.severity === 'error');
  const warnings = params.alerts.filter((a) => a.severity !== 'error');

  const lines: string[] = isBn
    ? [
        `*ExportOps সতর্কতা — ${params.companyName}*`,
        `মোট ${params.alerts.length}টি আইটেমে জরুরি মনোযোগ প্রয়োজন (${errors.length}টি ত্রুটি, ${warnings.length}টি সতর্কতা):`,
      ]
    : [
        `*ExportOps Alert — ${params.companyName}*`,
        `${params.alerts.length} item(s) need attention (${errors.length} error, ${warnings.length} warning):`,
      ];

  const top = [...errors, ...warnings].slice(0, 5);
  for (const item of top) {
    const icon = item.severity === 'error' ? '[ERR]' : '[WARN]';
    lines.push(`${icon} ${item.message}`);
  }
  if (params.alerts.length > 5) {
    lines.push(
      isBn
        ? `...এবং আরও ${params.alerts.length - 5}টি আইটেম।`
        : `...and ${params.alerts.length - 5} more item(s).`
    );
  }
  lines.push(isBn ? `ড্যাশবোর্ড: ${baseUrl}/dashboard` : `Dashboard: ${baseUrl}/dashboard`);
  return lines.join('\n');
}

export async function sendWhatsAppAlert(params: {
  to: string;
  body: string;
}): Promise<WhatsAppSendResult> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const apiVersion = process.env.WHATSAPP_API_VERSION?.trim() || 'v21.0';
  const normalizedTo = normalizeWhatsAppNumber(params.to);

  if (!normalizedTo) {
    return { sent: false, error: 'invalid_phone_number' };
  }
  if (!token || !phoneNumberId) {
    return { sent: false, skipped: true };
  }

  try {
    const res = await fetch(
      `https://graph.facebook.com/${encodeURIComponent(apiVersion)}/${encodeURIComponent(phoneNumberId)}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: normalizedTo,
          type: 'text',
          text: { preview_url: false, body: params.body },
        }),
      }
    );
    if (!res.ok) {
      return { sent: false, error: `whatsapp_status_${res.status}` };
    }
    return { sent: true };
  } catch {
    return { sent: false, error: 'whatsapp_network_error' };
  }
}
