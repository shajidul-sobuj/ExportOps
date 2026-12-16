import { escapeHtml, renderEmailLayout, type EmailLocale } from '@/lib/email/layout';
import { translate } from '@/lib/i18n/translations';

export interface InviteEmailParams {
  to: string;
  inviterName: string;
  companyName: string;
  role: string;
  token: string;
  /** Inviter's interface language. */
  locale?: EmailLocale;
}

export interface EmailSendResult {
  sent: boolean;
  skipped?: boolean;
  error?: string;
}

export function buildInviteEmail(params: InviteEmailParams, appUrl: string) {
  const baseUrl = appUrl.replace(/\/+$/, '');
  const acceptUrl = `${baseUrl}/invite/${encodeURIComponent(params.token)}`;
  const locale: EmailLocale = params.locale ?? 'en';
  const bn = locale === 'bn';
  const roleKey = ['owner', 'admin', 'member'].includes(params.role) ? `role.${params.role}` : null;
  const role = roleKey ? translate(locale, roleKey) : params.role;

  const subject = bn
    ? `${params.inviterName} আপনাকে ExportOps-এ ${params.companyName}-এ আমন্ত্রণ জানিয়েছেন`
    : `${params.inviterName} invited you to ${params.companyName} on ExportOps`;
  const intro = bn
    ? `${params.inviterName} আপনাকে ExportOps-এ ${params.companyName}-এ ${role} হিসেবে যোগ দিতে আমন্ত্রণ জানিয়েছেন।`
    : `${params.inviterName} invited you to join ${params.companyName} on ExportOps as ${role}.`;
  const what = bn
    ? 'ExportOps ব্যাংকে জমার আগে ইনভয়েস, প্যাকিং লিস্ট ও এলসির গরমিল ধরে।'
    : 'ExportOps checks invoices, packing lists and LCs for discrepancies before the bank does.';
  const expiry = bn
    ? 'এই আমন্ত্রণ 7 দিনে শেষ হবে। আপনি এটি আশা না করলে ইমেইলটি উপেক্ষা করুন।'
    : 'This invitation expires in 7 days. If you did not expect it, you can ignore this email.';
  const cta = bn ? 'আমন্ত্রণ গ্রহণ করুন' : 'Accept invitation';

  const text = [intro, '', what, '', `${cta}: ${acceptUrl}`, '', expiry].join('\n');
  const html = renderEmailLayout({
    locale,
    preheader: intro,
    heading: bn ? `${params.companyName}-এ আপনার আমন্ত্রণ` : `You're invited to ${params.companyName}`,
    bodyHtml: `<p style="margin:0 0 12px;">${escapeHtml(intro)}</p><p style="margin:0;color:#5b6b64;">${escapeHtml(what)}</p>`,
    cta: { label: cta, url: acceptUrl },
    footer: expiry,
  });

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
      : `<p style="margin:18px 0 6px;font-weight:700;color:${color};">${escapeHtml(title)} (${items.length})</p>
         <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e4ebe1;border-radius:10px;">${items
          .map(
            (a, idx) =>
              `<tr><td style="padding:10px 12px;${idx ? 'border-top:1px solid #e4ebe1;' : ''}font-size:14px;">${escapeHtml(a.message)}
                <div style="font-size:12px;color:#5b6b64;">${isBn ? 'নির্ধারিত' : 'Due'}: ${escapeHtml(formatDate(a.due_date))}</div></td>
               <td style="padding:10px 12px;${idx ? 'border-top:1px solid #e4ebe1;' : ''}text-align:right;white-space:nowrap;">
                <a href="${escapeHtml(linkFor(a))}" style="color:#165144;font-weight:600;font-size:13px;">${openLabel} &rarr;</a></td></tr>`
          )
          .join('')}</table>`;

  const html = renderEmailLayout({
    locale: isBn ? 'bn' : 'en',
    preheader: isBn ? `আজ ${count}টি আইটেমে মনোযোগ প্রয়োজন।` : `${count} item(s) need attention today.`,
    heading: isBn ? `দৈনিক সারাংশ — ${params.companyName}` : `Daily summary — ${params.companyName}`,
    bodyHtml: `<p style="margin:0;">${isBn ? `আজ ${count}টি আইটেমে মনোযোগ প্রয়োজন।` : `${count} item(s) need attention today.`}</p>
      ${renderGroupHtml(isBn ? 'জরুরি ত্রুটি' : 'Errors', '#b42318', errors)}
      ${renderGroupHtml(isBn ? 'সতর্কতা' : 'Warnings', '#9a6700', warnings)}`,
    cta: { label: isBn ? 'ড্যাশবোর্ড খুলুন' : 'Open dashboard', url: `${baseUrl}/dashboard` },
    footer: isBn
      ? `${params.companyName} · সেটিংস থেকে সতর্কতা বদলান: ${baseUrl}/settings · সাপোর্ট: ${support}`
      : `${params.companyName} · Change alerts in Settings: ${baseUrl}/settings · Support: ${support}`,
  });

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
  locale?: EmailLocale;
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

  await sendRawEmail({ to: [params.requesterEmail], ...buildUpgradeReceivedEmail({ ...params, appUrl }) });
}

export function buildUpgradeReceivedEmail(params: {
  companyName: string;
  requestedPlan: string;
  appUrl: string;
  locale?: EmailLocale;
}) {
  const locale: EmailLocale = params.locale ?? 'en';
  const bn = locale === 'bn';
  const plan = params.requestedPlan.charAt(0).toUpperCase() + params.requestedPlan.slice(1);
  const subject = bn ? `ExportOps: আপনার ${plan} আপগ্রেড অনুরোধ পেয়েছি` : `ExportOps: we received your ${plan} upgrade request`;
  const body = bn
    ? `${params.companyName}-এর জন্য ${plan} প্ল্যানের অনুরোধ পেয়েছি। আমরা 1 কর্মদিবসের মধ্যে যোগাযোগ করব। এর মধ্যে আপনার ওয়ার্কস্পেস আগের মতোই চলবে।`
    : `We received the ${plan} plan request for ${params.companyName}. We will contact you within 1 business day. Your workspace keeps working as before in the meantime.`;
  const settingsUrl = `${params.appUrl.replace(/\/+$/, '')}/settings`;
  const html = renderEmailLayout({
    locale,
    preheader: body,
    heading: bn ? 'আপগ্রেড অনুরোধ পেয়েছি' : 'Upgrade request received',
    bodyHtml: `<p style="margin:0;">${escapeHtml(body)}</p>`,
    cta: { label: bn ? 'প্ল্যান ও বিলিং দেখুন' : 'View plan & billing', url: settingsUrl },
    footer: bn ? 'আপনি ExportOps-এ প্ল্যান অনুরোধ করেছেন বলে এই ইমেইল পেয়েছেন।' : 'You received this email because you requested a plan change in ExportOps.',
  });
  return { subject, text: `${body}\n\n${settingsUrl}`, html };
}
