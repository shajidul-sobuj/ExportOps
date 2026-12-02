export interface InviteEmailParams {
  to: string;
  inviterName: string;
  companyName: string;
  role: string;
  token: string;
}

export interface EmailSendResult {
  sent: boolean;
  skipped?: boolean;
  error?: string;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function buildInviteEmail(params: InviteEmailParams, appUrl: string) {
  const baseUrl = appUrl.replace(/\/+$/, '');
  const acceptUrl = `${baseUrl}/invite/${encodeURIComponent(params.token)}`;
  const subject = `${params.inviterName} invited you to ${params.companyName} on ExportOps`;

  const text = [
    `${params.inviterName} invited you to join ${params.companyName} on ExportOps as a ${params.role}.`,
    '',
    `Accept your invitation: ${acceptUrl}`,
    '',
    'This invitation expires in 7 days.',
    'If you did not expect this invitation, you can safely ignore this email.',
  ].join('\n');

  const html = `
    <div style="font-family: Inter, system-ui, -apple-system, sans-serif; max-width: 560px; margin: 0 auto; color: #0f172a; line-height: 1.6;">
      <h2 style="margin-bottom: 12px;">You&apos;re invited to ${escapeHtml(params.companyName)}</h2>
      <p>${escapeHtml(params.inviterName)} invited you to join <strong>${escapeHtml(params.companyName)}</strong> on ExportOps as a <strong>${escapeHtml(params.role)}</strong>.</p>
      <p style="margin: 24px 0;">
        <a href="${escapeHtml(acceptUrl)}" style="display: inline-block; background: #10b981; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 600;">
          Accept invitation
        </a>
      </p>
      <p style="font-size: 13px; color: #475569;">Or copy this link into your browser:<br />${escapeHtml(acceptUrl)}</p>
      <p style="font-size: 13px; color: #64748b;">This invitation expires in 7 days.</p>
    </div>
  `.trim();

  return { subject, text, html, acceptUrl };
}

export async function sendInviteEmail(params: InviteEmailParams): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim() || 'ExportOps <alerts@exportops.local>';
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() || 'http://localhost:3000';

  const { subject, text, html } = buildInviteEmail(params, appUrl);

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
        to: [params.to],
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
