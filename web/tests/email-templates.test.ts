import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AUTH_TEMPLATES } from '@/lib/email/auth-templates';
import { buildDigestEmail, buildInviteEmail, buildUpgradeReceivedEmail } from '@/lib/email/resend';

const DIR = join(__dirname, '..', '..', 'supabase', 'templates');

describe('branded emails', () => {
  it('invite: EN and বাংলা, escaped, with the accept link and translated role', () => {
    const base = { to: 'a@b.co', inviterName: 'Rafiq <script>', companyName: 'Sample Garments', role: 'admin', token: 'tok 1' };
    const en = buildInviteEmail(base, 'https://app.example/');
    expect(en.acceptUrl).toBe('https://app.example/invite/tok%201');
    expect(en.html).toContain('lang="en"');
    expect(en.html).toContain('Rafiq &lt;script&gt;');
    expect(en.html).not.toContain('<script>');
    expect(en.text).toContain('as Admin');
    const bn = buildInviteEmail({ ...base, locale: 'bn' }, 'https://app.example');
    expect(bn.html).toContain('lang="bn"');
    expect(bn.subject).toContain('আমন্ত্রণ');
    expect(bn.text).toContain('অ্যাডমিন');
  });

  it('digest and upgrade confirmation use the branded layout in both languages', () => {
    const alerts = [{ id: '1', severity: 'error' as const, message: 'LC expires', due_date: '2026-12-20', shipment_id: 's1', lc_id: null, bond_entry_id: null }];
    const d = buildDigestEmail({ companyName: 'X', alerts, appUrl: 'https://app.example', locale: 'bn' });
    expect(d.html).toContain('#165144');
    expect(d.html).toContain('https://app.example/shipments/s1');
    expect(d.subject).toContain('1টি');
    const u = buildUpgradeReceivedEmail({ companyName: 'X', requestedPlan: 'growth', appUrl: 'https://app.example' });
    expect(u.subject).toContain('Growth');
    expect(u.html).toContain('https://app.example/settings');
  });

  it('Supabase auth templates keep the URL variable unescaped and match supabase/templates', () => {
    for (const [name, tpl] of Object.entries(AUTH_TEMPLATES)) {
      expect(tpl.html, name).toContain('href="{{ .ConfirmationURL }}"');
      expect(tpl.html, name).toMatch(/[ঀ-৿]/);
      const file = join(DIR, `${name}.html`);
      if (process.env.UPDATE_AUTH_TEMPLATES === '1') {
        if (!existsSync(DIR)) mkdirSync(DIR, { recursive: true });
        writeFileSync(file, `${tpl.html}\n`);
      }
      expect(readFileSync(file, 'utf8'), `${name}.html is stale: run UPDATE_AUTH_TEMPLATES=1 npx vitest run tests/email-templates.test.ts`).toBe(`${tpl.html}\n`);
    }
  });
});
