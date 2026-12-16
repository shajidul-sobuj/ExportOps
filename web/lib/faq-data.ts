import { RULE_IDS } from '@/lib/discrepancies/rule-catalogue';

export interface FaqRelatedLink {
  href: string;
  label: string;
}

export interface FaqItem {
  /**
   * Fixed, order-independent URL fragment identifier (e.g. `#data-privacy`).
   * Never reassign an existing `id` when reordering or adding questions so shared links stay valid.
   */
  id: string;
  question: string;
  answer: string;
  relatedLink?: FaqRelatedLink;
  /**
   * Rule IDs (R01–R28) rendered as direct `/help#Rxx` links inside the answer.
   * UI-only: never included in the FAQPage JSON-LD.
   */
  relatedRules?: readonly string[];
}

export const LANDING_FAQS: readonly FaqItem[] = [
  {
    id: 'bank-filing',
    question: 'Does ExportOps file directly with Customs or our bank?',
    answer:
      'No. ExportOps is a pre-submission compliance control tower. Your commercial team reviews extracted fields, clears discrepancies across all 28 deterministic rules (R01–R28), and exports the A4 Bank Submission Pack PDF to submit to your bank or C&F agent.',
    relatedLink: {
      href: '/help#rules',
      label: 'Browse all 28 compliance rules (R01–R28)',
    },
    relatedRules: RULE_IDS,
  },
  {
    id: 'ocr-bengali',
    question: 'How accurate is extraction on stamped scans and Bengali script?',
    answer:
      'Every PDF or phone photo runs through our Tesseract (English + বাংলা) OCR and Gemini structured-extraction pipeline, then opens in Review Studio with highlighted bounding boxes beside the original page. Bengali Unicode script is preserved as printed, and no extracted field enters compliance checks until a human confirms it.',
    relatedLink: {
      href: '/help',
      label: 'Read scanning & Bengali document tips',
    },
  },
  {
    id: 'file-formats',
    question: 'What file types, sizes, and export documents are supported?',
    answer:
      'You can upload PDF, JPEG, PNG, and WebP files up to 10 MB and 10 pages per document — including flatbed scans and phone photos. ExportOps cross-checks Commercial Invoices, Packing Lists, Letters of Credit (LC), Bills of Lading (B/L), and Utilization Declarations (UD).',
    relatedLink: {
      href: '/help',
      label: 'View upload guidelines in Help Center',
    },
  },
  {
    id: 'data-privacy',
    question: 'Are our commercial invoices and LCs used to train AI models?',
    answer:
      'No. Production deployments run on the paid Gemini API tier with strict per-company PostgreSQL Row-Level Security (RLS) and 5-minute signed storage URLs. Workspace owners can export a full JSON archive or permanently delete all company files and records at any time.',
    relatedLink: {
      href: '/privacy',
      label: 'Read our Privacy Policy',
    },
  },
  {
    id: 'demo-workspace',
    question: 'Can we test ExportOps before setting up our company?',
    answer:
      'Yes. Open the interactive Demo Workspace from the login page to inspect sample Bangladesh RMG shipments, Review Studio field highlighting, all 28 compliance rules, and BondIQ LC and UD tracking immediately — no credit card required.',
    relatedLink: {
      href: '/login',
      label: 'Open the interactive Demo Workspace',
    },
  },
  {
    id: 'pilot-billing',
    question: 'What happens after the 30-day free pilot, and how do we pay?',
    answer:
      'The free 30-day pilot includes 20 shipments, 100 documents, and 3 seats. After 30 days, an unupgraded workspace switches to read-only mode so your records remain safe and exportable. Paid plans are settled via A4 Proforma Invoice (bank transfer or bKash) in BDT or USD.',
    relatedLink: {
      href: '/pricing',
      label: 'Compare plans and BDT / USD pricing',
    },
  },
] as const;

export interface FaqJsonLd {
  '@context': 'https://schema.org';
  '@type': 'FAQPage';
  mainEntity: {
    '@type': 'Question';
    name: string;
    acceptedAnswer: {
      '@type': 'Answer';
      text: string;
    };
  }[];
}

/** Help Center deep link for one compliance rule (each rule is `<li id="R13">` on /help). */
export function ruleHelpHref(ruleId: string): string {
  return `/help#${ruleId}`;
}

/**
 * Generates Schema.org FAQPage structured data matching the exact questions and answers rendered.
 */
export function buildFaqJsonLd(items: readonly FaqItem[]): FaqJsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };
}

/**
 * Resolves a URL fragment (e.g. `#data-privacy`, `#faq-trigger-data-privacy`, or `#faq-panel-data-privacy`)
 * to its stable FAQ item ID, or `null` if no item matches.
 */
export function resolveFaqIdFromHash(hash: string, items: readonly FaqItem[]): string | null {
  if (!hash) return null;
  let cleaned = hash.replace(/^#/, '').trim();
  try {
    cleaned = decodeURIComponent(cleaned);
  } catch {
    // keep raw cleaned string if percent-encoding is malformed
  }
  if (!cleaned) return null;

  for (const item of items) {
    if (
      cleaned === item.id ||
      cleaned === `faq-trigger-${item.id}` ||
      cleaned === `faq-panel-${item.id}`
    ) {
      return item.id;
    }
  }
  return null;
}
