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

export interface DigestAlertItem {
  id: string;
  severity: 'error' | 'warning' | 'info';
  message: string;
  due_date: string | null;
  shipment_id: string | null;
  lc_id: string | null;
  bond_entry_id: string | null;
}

export function buildDigestEmail(params: {
  companyName: string;
  alerts: DigestAlertItem[];
  appUrl: string;
  supportEmail?: string;
  locale?: 'en' | 'bn';
}) {
  const baseUrl = params.appUrl.replace(/\/+$/, '');
  const support = params.supportEmail || 'support@exportops.local';
  const count = params.alerts.length;
  const isBn = params.locale === 'bn';
  const subject = isBn
    ? `ExportOps: ${count}টি আইটেমে মনোযোগ প্রয়োজন (${params.companyName})`
    : `ExportOps: ${count} item(s) need attention (${params.companyName})`;

  const linkFor = (a: DigestAlertItem) => {
    if (a.shipment_id) return `${baseUrl}/shipments/${a.shipment_id}`;
    if (a.lc_id) return `${baseUrl}/bonds/lc/${a.lc_id}`;
    if (a.bond_entry_id) return `${baseUrl}/bonds/entry/${a.bond_entry_id}`;
    return `${baseUrl}/notifications`;
  };

  const errors = params.alerts.filter((a) => a.severity === 'error');
  const warnings = params.alerts.filter((a) => a.severity !== 'error');

  const formatDate = (iso: string | null) => {
    if (!iso) return '—';
    const d = new Date(`${iso}T00:00:00Z`);
    if (Number.isNaN(d.getTime())) return iso;
    return new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Dhaka',
    }).format(d);
  };

  const textLines: string[] = [
    isBn
      ? `${params.companyName}-এর দৈনিক কমপ্লায়েন্স সারসংক্ষেপ:`
      : `Daily summary for ${params.companyName}:`,
    '',
  ];
  if (errors.length > 0) {
    textLines.push(isBn ? 'জরুরি ত্রুটি (ERRORS):' : 'ERRORS:');
    for (const a of errors) {
      textLines.push(`- ${a.message} (Due: ${formatDate(a.due_date)}) -> ${linkFor(a)}`);
    }
    textLines.push('');
  }
  if (warnings.length > 0) {
    textLines.push(isBn ? 'সতর্কতা (WARNINGS):' : 'WARNINGS:');
    for (const a of warnings) {
      textLines.push(`- ${a.message} (Due: ${formatDate(a.due_date)}) -> ${linkFor(a)}`);
    }
    textLines.push('');
  }
  textLines.push(
    isBn
      ? `${params.companyName} · সেটিংস থেকে সতর্কতা পরিচালনা করুন: ${baseUrl}/settings · সাপোর্ট: ${support}`
      : `${params.companyName} · Manage alerts in Settings: ${baseUrl}/settings · Support: ${support}`
  );

  const openLabel = isBn ? 'ExportOps-এ খুলুন' : 'Open in ExportOps';
  const renderGroupHtml = (title: string, color: string, items: DigestAlertItem[]) =>
    items.length === 0
      ? ''
      : `<h3 style="color:${color};margin:18px 0 8px;">${title} (${items.length})</h3><ul style="padding-left:18px;">${items
          .map(
            (a) =>
              `<li style="margin-bottom:8px;">${escapeHtml(a.message)} <span style="color:#64748b;">(Due: ${escapeHtml(
                formatDate(a.due_date)
              )})</span> — <a href="${escapeHtml(linkFor(a))}">${openLabel}</a></li>`
          )
          .join('')}</ul>`;

  const html = `
    <div style="font-family:Inter,'Noto Sans Bengali',system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;line-height:1.6;">
      <h2>${isBn ? 'ExportOps দৈনিক কন্ট্রোল টাওয়ার' : 'ExportOps Daily Control Tower'} — ${escapeHtml(params.companyName)}</h2>
      <p>${isBn ? `আজ ${count}টি আইটেমে মনোযোগ প্রয়োজন।` : `${count} item(s) need attention today.`}</p>
      ${renderGroupHtml(isBn ? 'জরুরি ত্রুটি' : 'Errors', '#dc2626', errors)}
      ${renderGroupHtml(isBn ? 'সতর্কতা' : 'Warnings', '#d97706', warnings)}
      <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0;" />
      <p style="font-size:12px;color:#64748b;">
        ${escapeHtml(params.companyName)} &middot;
        <a href="${escapeHtml(baseUrl)}/settings">${isBn ? 'সেটিংসে সতর্কতা পরিচালনা করুন' : 'Manage alerts in Settings'}</a> &middot;
        ${escapeHtml(support)}
      </p>
    </div>
  `.trim();

  return { subject, text: textLines.join('\n'), html };
}

export async function sendRawEmail(params: {
  to: string[];
  subject: string;
  html: string;
  text: string;
}): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim() || 'ExportOps <alerts@exportops.local>';

  if (!apiKey || params.to.length === 0) {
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
        to: params.to,
        subject: params.subject,
        html: params.html,
        text: params.text,
      }),
    });
    if (!res.ok) return { sent: false, error: `resend_status_${res.status}` };
    return { sent: true };
  } catch {
    return { sent: false, error: 'resend_network_error' };
  }
}

export async function sendDigestEmail(params: {
  to: string[];
  companyName: string;
  alerts: DigestAlertItem[];
  locale?: 'en' | 'bn';
}): Promise<EmailSendResult> {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() || 'http://localhost:3000';
  const built = buildDigestEmail({
    companyName: params.companyName,
    alerts: params.alerts,
    appUrl,
    supportEmail: process.env.OPS_EMAIL?.trim(),
    locale: params.locale,
  });
  return sendRawEmail({ to: params.to, subject: built.subject, html: built.html, text: built.text });
}

export async function sendUpgradeRequestEmails(params: {
  companyName: string;
  requesterEmail: string;
  requestedPlan: string;
  message?: string | null;
}): Promise<void> {
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL?.trim() || 'http://localhost:3000').replace(/\/+$/, '');
  const opsEmail = process.env.OPS_EMAIL?.trim();

  if (opsEmail) {
    await sendRawEmail({
      to: [opsEmail],
      subject: `ExportOps upgrade request: ${params.companyName} -> ${params.requestedPlan}`,
      text: `Company: ${params.companyName}\nRequester: ${params.requesterEmail}\nPlan: ${params.requestedPlan}\nMessage: ${params.message || '—'}\nAdmin: ${appUrl}/admin`,
      html: `<p><strong>Company:</strong> ${escapeHtml(params.companyName)}</p><p><strong>Requester:</strong> ${escapeHtml(params.requesterEmail)}</p><p><strong>Requested Plan:</strong> ${escapeHtml(params.requestedPlan)}</p><p><strong>Message:</strong> ${escapeHtml(params.message || '—')}</p><p><a href="${escapeHtml(appUrl)}/admin">Open Admin Console</a></p>`,
    });
  }

  await sendRawEmail({
    to: [params.requesterEmail],
    subject: `ExportOps: we received your ${params.requestedPlan} upgrade request`,
    text: 'We received your request and will contact you within 1 business day.',
    html: '<p>We received your request and will contact you within 1 business day.</p>',
  });
}
