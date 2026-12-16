/**
 * Branded, email-client-safe HTML layout (tables + inline styles, no web fonts
 * required). Brand: forest #165144, mint #41B784, pale #D2E3AA (tailwind.config.ts).
 */
export type EmailLocale = 'en' | 'bn';

export function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export interface EmailLayoutParams {
  locale: EmailLocale;
  /** Hidden inbox preview line (plain text). */
  preheader: string;
  /** Plain-text heading. */
  heading: string;
  /** Trusted HTML; callers escape any user data inside it. */
  bodyHtml: string;
  cta?: { label: string; url: string };
  /** Plain-text footer note. */
  footer: string;
}

const FONT = "Inter,'Segoe UI',Roboto,Helvetica,Arial,'Noto Sans Bengali','Nirmala UI',Vrinda,'Bangla MN','Kohinoor Bangla',sans-serif";

export function renderEmailLayout(p: EmailLayoutParams): string {
  const cta = p.cta
    ? `<tr><td style="padding:8px 32px 8px;">
        <a href="${escapeHtml(p.cta.url)}" style="display:inline-block;background:#165144;color:#ffffff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:600;font-size:15px;">${escapeHtml(p.cta.label)}</a>
      </td></tr>
      <tr><td style="padding:4px 32px 0;font-size:12px;color:#5b6b64;word-break:break-all;">${escapeHtml(p.cta.url)}</td></tr>`
    : '';

  return `<!DOCTYPE html>
<html lang="${p.locale}">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /><title>${escapeHtml(p.heading)}</title></head>
<body style="margin:0;padding:0;background:#f3f6f1;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(p.preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f6f1;font-family:${FONT};">
    <tr><td align="center" style="padding:28px 12px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border:1px solid #dfe7dc;border-radius:16px;overflow:hidden;">
        <tr><td style="background:#165144;padding:18px 32px;">
          <span style="display:inline-block;width:28px;height:28px;line-height:28px;text-align:center;border-radius:8px;background:#41B784;color:#0b1612;font-weight:700;font-size:15px;vertical-align:middle;">E</span>
          <span style="color:#ffffff;font-weight:700;font-size:17px;vertical-align:middle;margin-left:8px;">Export<span style="color:#D2E3AA;">Ops</span></span>
        </td></tr>
        <tr><td style="padding:28px 32px 4px;color:#10231d;font-size:20px;font-weight:700;line-height:1.35;">${escapeHtml(p.heading)}</td></tr>
        <tr><td style="padding:8px 32px 16px;color:#2c3d36;font-size:15px;line-height:1.6;">${p.bodyHtml}</td></tr>
        ${cta}
        <tr><td style="padding:24px 32px 28px;">
          <div style="border-top:1px solid #e4ebe1;padding-top:14px;font-size:12px;color:#5b6b64;line-height:1.5;">${escapeHtml(p.footer)}</div>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}
