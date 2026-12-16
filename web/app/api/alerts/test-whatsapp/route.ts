import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { enforceRateLimit, RATE_LIMIT_MUTATION } from '@/lib/security/rate-limit';
import { normalizeWhatsAppNumber, sendWhatsAppAlert } from '@/lib/alerts/whatsapp';
import { apiError } from '@/lib/api/response';
import { readJsonBody } from '@/lib/api/read-json';

const TestWhatsAppSchema = z.object({
  phone: z.string().trim().min(7, 'Enter a valid WhatsApp phone number.').max(32),
  locale: z.enum(['en', 'bn']).optional(),
});

export async function POST(request: NextRequest) {
  const auth = await requireCompanyAuth({ roles: ['owner', 'admin'] });
  if (!auth.ok) return auth.response;

  const { user, activeCompany } = auth.ctx;
  const limited = await enforceRateLimit(user.id, 'test_whatsapp', RATE_LIMIT_MUTATION);
  if (limited) return limited;

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }

  const parsed = TestWhatsAppSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid phone.');
  }

  const normalized = normalizeWhatsAppNumber(parsed.data.phone);
  if (!normalized) {
    return apiError(
      400,
      'invalid_phone',
      'Enter a valid Bangladesh (01XXXXXXXXX / +8801XXXXXXXXX) or international number.'
    );
  }

  const isBn = (parsed.data.locale ?? activeCompany.preferred_locale) === 'bn';
  const testMessage = isBn
    ? `ExportOps টেস্ট সতর্কতা (${activeCompany.name}): আপনার WhatsApp সতর্কতা সঠিকভাবে যুক্ত হয়েছে।`
    : `ExportOps Test Alert (${activeCompany.name}): Your WhatsApp alerts are connected and ready.`;

  const res = await sendWhatsAppAlert({ to: normalized, body: testMessage });

  await writeAuditLog({
    companyId: activeCompany.id,
    userId: user.id,
    action: 'alerts.whatsapp_test',
    entity: 'company',
    entityId: activeCompany.id,
    after: { sent: res.sent, skipped: res.skipped ?? false },
  });

  if (res.skipped) {
    return NextResponse.json({
      sent: false,
      skipped: true,
      normalized_phone: `+${normalized}`,
      message:
        'Number format verified. Configure WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID on the server to enable live Meta WhatsApp delivery.',
    });
  }

  if (!res.sent) {
    return apiError(502, 'whatsapp_failed', 'Could not deliver WhatsApp message via Meta Cloud API.');
  }

  return NextResponse.json({
    sent: true,
    normalized_phone: `+${normalized}`,
    message: 'Test WhatsApp alert sent successfully.',
  });
}
