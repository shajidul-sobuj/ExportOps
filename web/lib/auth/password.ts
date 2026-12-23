import { z } from 'zod';

/** Minimum password length across sign-up and password reset (docs/IMPLEMENTATION.md §5). */
export const MIN_PASSWORD_LENGTH = 10;

export const passwordPolicySchema = z
  .string()
  .min(MIN_PASSWORD_LENGTH, `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);

export function isPasswordLengthValid(password: string): boolean {
  return password.length >= MIN_PASSWORD_LENGTH;
}
