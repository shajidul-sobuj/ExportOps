import { RULE_IDS } from '@/lib/discrepancies/rule-catalogue';
import { RULE_TITLES } from '@/lib/discrepancies/rule-help';
import { LANDING_FAQS } from '@/lib/faq-data';

export interface SiteDirectoryEntry {
  href: string;
  title: string;
  description: string;
  category: 'Product' | 'Help & Compliance' | 'Account & Legal';
  keywords: string[];
}

export const SITE_DIRECTORY: readonly SiteDirectoryEntry[] = [
  {
    href: '/',
    title: 'Home — ExportOps',
    description: 'Overview of Bangladesh RMG pre-shipment LC & document compliance control tower.',
    category: 'Product',
    keywords: ['home', 'landing', 'overview', 'exportops', 'rmg', 'compliance', 'control tower'],
  },
  {
    href: '/#how-it-works',
    title: 'How ExportOps works',
    description: 'Four-step workflow from document upload and OCR review to A4 Bank Submission Pack.',
    category: 'Product',
    keywords: ['workflow', 'steps', 'upload', 'review', 'bank pack', 'ocr'],
  },
  {
    href: '/#platform',
    title: 'Interactive platform preview',
    description: 'Explore Review Studio bounding boxes, discrepancy checks, and BondIQ without an account.',
    category: 'Product',
    keywords: ['preview', 'demo', 'tour', 'review studio', 'bondiq', 'bounding boxes'],
  },
  {
    href: '/#security',
    title: 'Security & data isolation',
    description: 'PostgreSQL Row-Level Security, 5-minute signed URLs, human confirmation, and full data wipe.',
    category: 'Product',
    keywords: ['security', 'rls', 'privacy', 'isolation', 'signed url', 'encryption'],
  },
  {
    href: '/pricing',
    title: 'Pricing & plans (BDT / USD)',
    description: '30-day free Pilot, Starter, Growth, and Enterprise B2B plans billed in BDT or USD.',
    category: 'Product',
    keywords: ['pricing', 'plans', 'cost', 'bdt', 'usd', 'pilot', 'starter', 'growth', 'enterprise', 'billing', 'bkash'],
  },
  {
    href: '/pricing#compare',
    title: 'Compare all plan features',
    description: 'Side-by-side matrix of shipment limits, document quotas, team seats, and invoicing.',
    category: 'Product',
    keywords: ['compare', 'features', 'limits', 'seats', 'quota', 'invoice', 'tax'],
  },
  {
    href: '/help',
    title: 'Help Center & Guides',
    description: 'Document scanning tips, Bengali (বাংলা) OCR guidance, BondIQ balance formula, and onboarding.',
    category: 'Help & Compliance',
    keywords: ['help', 'guides', 'bengali', 'বাংলা', 'tesseract', 'ocr', 'phone photo', 'upload', 'bondiq'],
  },
  {
    href: '/help#rules',
    title: '28 Compliance Rules (R01–R28)',
    description: 'Full deterministic rule catalogue explaining why banks reject documents and how to fix each issue.',
    category: 'Help & Compliance',
    keywords: ['rules', 'r01', 'r28', 'discrepancy', 'lc', 'invoice', 'packing list', 'bill of lading', 'ud'],
  },
  {
    href: '/faq',
    title: 'Frequently asked questions (FAQ)',
    description:
      'Direct answers on bank filing, stamped scans and Bengali OCR, 28 compliance rules, team access, BondIQ tracking, privacy, and pilot billing.',
    category: 'Help & Compliance',
    keywords: ['faq', 'questions', 'answers', 'customs', 'bank', 'training', 'pilot', 'bondiq', 'roles'],
  },
  {
    href: '/signup',
    title: 'Start free 30-day pilot',
    description: 'Create your ExportOps workspace with 20 shipments, 100 documents, and 3 team seats.',
    category: 'Account & Legal',
    keywords: ['signup', 'register', 'create account', 'trial', 'pilot'],
  },
  {
    href: '/login',
    title: 'Sign in & Demo Workspace',
    description: 'Sign in to your company workspace or open the interactive Demo Workspace.',
    category: 'Account & Legal',
    keywords: ['login', 'sign in', 'demo', 'workspace', 'account'],
  },
  {
    href: '/privacy',
    title: 'Privacy Policy',
    description: 'How ExportOps stores, isolates, exports, and deletes your export documents and account data.',
    category: 'Account & Legal',
    keywords: ['privacy', 'data', 'gdpr', 'delete', 'export', 'hosting'],
  },
  {
    href: '/terms',
    title: 'Terms of Service',
    description: 'Service terms, pre-submission review responsibilities, and billing terms for ExportOps.',
    category: 'Account & Legal',
    keywords: ['terms', 'legal', 'service', 'agreement'],
  },
  {
    href: '/newsletter/unsubscribe',
    title: 'Unsubscribe from email updates',
    description: 'Stop receiving monthly ExportOps compliance guides and product update emails.',
    category: 'Account & Legal',
    keywords: ['unsubscribe', 'email', 'newsletter', 'opt out'],
  },
] as const;

export interface SiteSearchResult {
  href: string;
  title: string;
  description: string;
  kind: 'Page' | 'Rule' | 'FAQ';
}

export function searchPublicSite(rawQuery: string, limit = 12): SiteSearchResult[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];
  const tokens = q.split(/\s+/).filter(Boolean);

  const scored: { result: SiteSearchResult; score: number }[] = [];

  for (const entry of SITE_DIRECTORY) {
    const haystack = `${entry.title} ${entry.description} ${entry.keywords.join(' ')} ${entry.href}`.toLowerCase();
    if (!tokens.every((t) => haystack.includes(t))) continue;
    let score = 10;
    if (entry.title.toLowerCase().includes(q)) score += 20;
    if (entry.keywords.some((k) => k === q)) score += 15;
    scored.push({
      score,
      result: {
        href: entry.href,
        title: entry.title,
        description: entry.description,
        kind: 'Page',
      },
    });
  }

  for (const faq of LANDING_FAQS) {
    const haystack = `${faq.question} ${faq.answer} ${faq.id}`.toLowerCase();
    if (!tokens.every((t) => haystack.includes(t))) continue;
    scored.push({
      score: faq.question.toLowerCase().includes(q) ? 18 : 8,
      result: {
        href: `/faq#${faq.id}`,
        title: faq.question,
        description: faq.answer,
        kind: 'FAQ',
      },
    });
  }

  for (const id of RULE_IDS) {
    const title = RULE_TITLES[id];
    const haystack = `${id} ${title}`.toLowerCase();
    if (!tokens.every((t) => haystack.includes(t))) continue;
    scored.push({
      score: id.toLowerCase() === q ? 30 : 12,
      result: {
        href: `/help#${id}`,
        title: `${id} · ${title}`,
        description: `Deterministic pre-shipment compliance rule ${id} in the ExportOps rule catalogue.`,
        kind: 'Rule',
      },
    });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.result);
}
