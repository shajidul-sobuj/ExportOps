import { describe, expect, it } from 'vitest';
import {
  canChangeRole,
  canDeleteData,
  canManageMembers,
  hasRole,
  isAdminEmail,
  sanitizeRedirectPath,
} from '@/lib/auth/roles';
import { canAddSeat, getPlanLimits, isPilotExpired } from '@/lib/plans';
import { buildInviteEmail } from '@/lib/email/resend';

describe('Role and tenancy helpers', () => {
  it('enforces owner/admin/member permissions accurately', () => {
    expect(hasRole('owner', ['owner'])).toBe(true);
    expect(hasRole('admin', ['owner'])).toBe(false);
    expect(hasRole(null, ['member'])).toBe(false);

    expect(canManageMembers('owner')).toBe(true);
    expect(canManageMembers('admin')).toBe(true);
    expect(canManageMembers('member')).toBe(false);

    expect(canChangeRole('owner')).toBe(true);
    expect(canChangeRole('admin')).toBe(false);
    expect(canChangeRole('member')).toBe(false);

    expect(canDeleteData('owner')).toBe(true);
    expect(canDeleteData('admin')).toBe(true);
    expect(canDeleteData('member')).toBe(false);
  });

  it('matches allow-listed platform admin emails case-insensitively', () => {
    const allowList = 'ops@exportops.bd, Founder@ExportOps.bd ';
    expect(isAdminEmail('founder@exportops.bd', allowList)).toBe(true);
    expect(isAdminEmail('OPS@EXPORTOPS.BD', allowList)).toBe(true);
    expect(isAdminEmail('user@factory.com', allowList)).toBe(false);
    expect(isAdminEmail('ops@exportops.bd', '')).toBe(false);
  });

  it('sanitizes redirect paths to prevent open redirects', () => {
    expect(sanitizeRedirectPath('/settings')).toBe('/settings');
    expect(sanitizeRedirectPath('/invite/abc123')).toBe('/invite/abc123');
    expect(sanitizeRedirectPath('https://evil.example')).toBe('/dashboard');
    expect(sanitizeRedirectPath('//evil.example/path')).toBe('/dashboard');
    expect(sanitizeRedirectPath('/\\evil')).toBe('/dashboard');
    expect(sanitizeRedirectPath(null, '/onboarding')).toBe('/onboarding');
  });
});

describe('Plan seat limits and pilot expiry', () => {
  it('computes seat limits including active members and pending invites', () => {
    expect(getPlanLimits('pilot').seats).toBe(3);
    expect(canAddSeat('pilot', 2, 0)).toEqual({ allowed: true, used: 2, limit: 3 });
    expect(canAddSeat('pilot', 2, 1)).toEqual({ allowed: false, used: 3, limit: 3 });
    expect(canAddSeat('enterprise', 50, 10).allowed).toBe(true);
  });

  it('detects expired pilots without blocking paid plans', () => {
    const now = new Date('2026-12-10T00:00:00Z');
    expect(isPilotExpired('pilot', '2026-12-01T00:00:00Z', now)).toBe(true);
    expect(isPilotExpired('pilot', '2026-12-25T00:00:00Z', now)).toBe(false);
    expect(isPilotExpired('starter', '2026-12-01T00:00:00Z', now)).toBe(false);
  });
});

describe('Invite email formatting', () => {
  it('builds subject, plain text, and escaped HTML per Section 10.3', () => {
    const email = buildInviteEmail(
      {
        to: 'new@factory.com',
        inviterName: 'Rafiq <Export>',
        companyName: 'Apex Garments & Knit',
        role: 'member',
        token: 'tok_1234567890',
      },
      'https://app.exportops.bd/'
    );

    expect(email.subject).toBe('Rafiq <Export> invited you to Apex Garments & Knit on ExportOps');
    expect(email.acceptUrl).toBe('https://app.exportops.bd/invite/tok_1234567890');
    expect(email.text).toContain('https://app.exportops.bd/invite/tok_1234567890');
    expect(email.text).toContain('7 days');
    expect(email.html).toContain('Rafiq &lt;Export&gt;');
    expect(email.html).toContain('Apex Garments &amp; Knit');
  });
});
