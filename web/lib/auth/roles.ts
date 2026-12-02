export type MemberRole = 'owner' | 'admin' | 'member';

export const ACTIVE_COMPANY_COOKIE = 'active_company';

export function hasRole(role: MemberRole | null | undefined, allowed: readonly MemberRole[]): boolean {
  if (!role) return false;
  return allowed.includes(role);
}

export function canManageMembers(role: MemberRole | null | undefined): boolean {
  return hasRole(role, ['owner', 'admin']);
}

export function canChangeRole(role: MemberRole | null | undefined): boolean {
  return hasRole(role, ['owner']);
}

export function canDeleteData(role: MemberRole | null | undefined): boolean {
  return hasRole(role, ['owner', 'admin']);
}

export function isAdminEmail(
  email: string | null | undefined,
  adminEmailsEnv: string | undefined = process.env.ADMIN_EMAILS
): boolean {
  if (!email || !adminEmailsEnv) return false;
  const target = email.trim().toLowerCase();
  return adminEmailsEnv
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean)
    .includes(target);
}

export function sanitizeRedirectPath(raw: string | null | undefined, fallback = '/dashboard'): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return fallback;
  }
  return trimmed;
}
