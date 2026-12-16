/**
 * Pure client- and server-safe email validation for the footer newsletter sign-up.
 * Keeps error copy consistent across blur/submit validation and API responses.
 */
export const EMAIL_FORMAT_ERROR = 'Enter an email address (e.g. name@example.com)';
export const CONSENT_REQUIRED_ERROR =
  'Tick the consent box to receive monthly updates by email.';

// Practical RFC-style check: non-empty local part, single @, domain with dot and >= 2-char TLD, no spaces.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmailAddress(raw: string): boolean {
  const value = raw.trim();
  if (!value || value.length > 254) return false;
  return EMAIL_PATTERN.test(value);
}
