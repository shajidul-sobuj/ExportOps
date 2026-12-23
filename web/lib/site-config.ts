/**
 * Business and legal details shown on public pages. One place for the team to fill in before a
 * public launch. A `null` value renders as a visible "[FILL: …]" marker (kept on purpose, see
 * docs/DECISIONS.md) and is reported by `scripts/preflight.ts`.
 */
export const SITE_CONFIG = {
  legalName: 'ExportOps (by Team Extokened)' as string | null,
  registeredAddress: 'Dhaka, Bangladesh' as string | null,
  supportEmail: 'sajidislam1405@gmail.com' as string | null,
  /** Bank account / bKash merchant details shown under "Billing & payment instructions". */
  paymentInstructions:
    'For bank transfer or bKash, email your invoice number to sajidislam1405@gmail.com and we reply with the account details. Your plan switches on once payment is confirmed.' as
      | string
      | null,
  /** Facts about where data is processed (used by the privacy page). */
  /** Optional social profiles; an icon shows in the landing footer only when its URL is set. */
  social: {
    linkedin: process.env.NEXT_PUBLIC_SOCIAL_LINKEDIN?.trim() || null,
    facebook: process.env.NEXT_PUBLIC_SOCIAL_FACEBOOK?.trim() || null,
    youtube: process.env.NEXT_PUBLIC_SOCIAL_YOUTUBE?.trim() || null,
    x: process.env.NEXT_PUBLIC_SOCIAL_X?.trim() || null,
  } as Record<'linkedin' | 'facebook' | 'youtube' | 'x', string | null>,
  hosting: {
    web: 'Vercel (web application and scheduled alert triggers)',
    database: 'Supabase (Postgres database, file storage and sign-in), Tokyo region (ap-northeast-1)',
    worker: 'Microsoft Azure Container Apps, Korea Central region (Seoul), for OCR and rule checks',
  },
};

export type SiteConfigKey = 'legalName' | 'registeredAddress' | 'supportEmail' | 'paymentInstructions';

const LABELS: Record<SiteConfigKey, string> = {
  legalName: 'legal / trading name',
  registeredAddress: 'registered address',
  supportEmail: 'support email',
  paymentInstructions: 'bank transfer account details, bKash merchant number, and invoicing process',
};

/** The configured value, or a visible "[FILL: …]" marker while it is still missing. */
export function siteValue(key: SiteConfigKey): string {
  return SITE_CONFIG[key] ?? `[FILL: ${LABELS[key]}]`;
}

export function missingSiteConfig(): SiteConfigKey[] {
  return (Object.keys(LABELS) as SiteConfigKey[]).filter((k) => !SITE_CONFIG[k]);
}
