import { RULE_IDS } from '@/lib/discrepancies/rule-catalogue';
import type { UiLocale } from '@/lib/i18n/translations';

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

const EN_FAQS: readonly FaqItem[] = [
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
    question: 'How does extraction handle stamped scans and Bengali script?',
    answer:
      'Every PDF or phone photo runs through our Tesseract (English + বাংলা) OCR and Gemini structured-extraction pipeline, then opens in Review Studio with highlighted bounding boxes beside the original page. Bengali Unicode script is preserved as printed, Bengali numerals in amounts and IDs are normalised for rule checks, and no extracted field enters compliance checks until a human confirms it.',
    relatedLink: {
      href: '/help#bangla',
      label: 'Read scanning & Bengali document tips',
    },
  },
  {
    id: 'file-formats',
    question: 'What file types, sizes, and export documents are supported?',
    answer:
      'You can upload PDF, JPEG, PNG, and WebP files up to 10 MB and 10 pages per document — including flatbed scans and phone photos. ExportOps cross-checks Commercial Invoices, Packing Lists, Letters of Credit (LC), Bills of Lading (B/L), and Utilization Declarations (UD).',
    relatedLink: {
      href: '/help#upload',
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
      'The free 30-day pilot includes 20 shipments, 100 documents, and 3 seats. After 30 days, an unupgraded workspace switches to read-only mode so your records remain safe and exportable. Paid plans (Starter and Growth) can be settled online via SSLCommerz or via A4 Proforma Invoice (bank transfer or bKash) in BDT or USD.',
    relatedLink: {
      href: '/pricing',
      label: 'Compare plans and BDT / USD pricing',
    },
  },
  {
    id: 'rules-documents',
    question: 'Which documents and rules does ExportOps check?',
    answer:
      'ExportOps validates Commercial Invoices, Packing Lists, Letters of Credit (LC), Bills of Lading (B/L), and Utilization Declarations (UD) across 28 fixed rules (R01–R28). Once your team confirms extracted fields, the rule engine checks currency and LC limits with tolerance, cumulative LC drawdowns, expiry and latest shipment dates, party names, PO and LC references, quantities, carton totals, gross and net weights, B/L on-board dates and ports, and UD validity.',
    relatedLink: {
      href: '/help#rules',
      label: 'Inspect the R01–R28 rule catalogue',
    },
  },
  {
    id: 'team-access',
    question: 'Who in our company can see our documents?',
    answer:
      'Only invited members of your company workspace. Every database table and the private storage bucket are scoped by company_id with PostgreSQL Row-Level Security (RLS), and original files open through 5-minute signed URLs. Three roles control permissions — owner (billing, settings, and company deletion), admin (member invites and data deletion), and member (uploading, confirming extractions, and resolving discrepancies) — with every action recorded in the audit log.',
    relatedLink: {
      href: '/privacy',
      label: 'Read our security and privacy controls',
    },
  },
  {
    id: 'bondiq-tracking',
    question: 'Does ExportOps track LC, UD and bond balances?',
    answer:
      'Yes. BondIQ calculates live LC balances from confirmed commercial invoices linked to each LC — including plus/minus tolerance — alongside your UD, back-to-back LC, and bond licence utilization register. Daily checks alert your team in-app, by English or বাংলা email digest, and via optional WhatsApp alerts at 14, 7, 3, 1, and 0 days before LC expiry, latest shipment dates, or bond expiry, and when a bond drops below 10% remaining.',
    relatedLink: {
      href: '/help#lc-balance',
      label: 'See how LC and bond balances are calculated',
    },
  },
] as const;

const BN_FAQS: readonly FaqItem[] = [
  {
    id: 'bank-filing',
    question: 'ExportOps কি সরাসরি কাস্টমস বা ব্যাংকে ডকুমেন্ট জমা দেয়?',
    answer:
      'না। ExportOps একটি প্রি-শিপমেন্ট কমপ্লায়েন্স কন্ট্রোল টাওয়ার। আপনার কমার্শিয়াল টিম রিভিউ স্টুডিওতে এক্সট্র্যাক্ট করা ফিল্ড যাচাই করে, 28টি নির্ধারিত রুল (R01–R28)-এর গরমিল সমাধান করে এবং ব্যাংক বা C&F এজেন্টের কাছে জমা দেওয়ার জন্য A4 ব্যাংক প্যাক PDF এক্সপোর্ট করে।',
    relatedLink: {
      href: '/help#rules',
      label: 'সব 28টি কমপ্লায়েন্স রুল (R01–R28) দেখুন',
    },
    relatedRules: RULE_IDS,
  },
  {
    id: 'ocr-bengali',
    question: 'সিলযুক্ত স্ক্যান ও বাংলা লেখা এক্সট্র্যাকশন কীভাবে পরিচালনা করে?',
    answer:
      'প্রতিটি PDF বা ফোনের ছবি আমাদের Tesseract (ইংরেজি + বাংলা) OCR এবং Gemini স্ট্রাকচার্ড-এক্সট্র্যাকশন পাইপলাইনে প্রক্রিয়াকরণ হয়, তারপর মূল পেজের পাশে হাইলাইট করা বক্সসহ রিভিউ স্টুডিওতে খোলে। বাংলা ইউনিকোড লেখা যেমন ছাপা আছে তেমনই সংরক্ষিত থাকে, মূল্য ও আইডির বাংলা সংখ্যা রুল যাচাইয়ের জন্য লাতিন ডিজিটে রূপান্তর করা হয় এবং টিম সদস্য নিশ্চিত না করা পর্যন্ত কোনো ফিল্ড রুল যাচাইয়ে ব্যবহৃত হয় না।',
    relatedLink: {
      href: '/help#bangla',
      label: 'স্ক্যানিং ও বাংলা ডকুমেন্ট টিপস পড়ুন',
    },
  },
  {
    id: 'file-formats',
    question: 'কোন ফাইল ফরম্যাট, সাইজ এবং এক্সপোর্ট ডকুমেন্ট সাপোর্ট করে?',
    answer:
      'প্রতি ডকুমেন্টে সর্বোচ্চ 10 MB এবং 10 পেজ পর্যন্ত PDF, JPEG, PNG ও WebP ফাইল আপলোড করা যায় — ফ্ল্যাটবেড স্ক্যান ও ফোনের ছবি উভয়ই। ExportOps কমার্শিয়াল ইনভয়েস, প্যাকিং লিস্ট, লেটার অব ক্রেডিট (LC), বিল অব লেডিং (B/L) এবং ইউটিলাইজেশন ডিক্লারেশন (UD) ক্রস-চেক করে।',
    relatedLink: {
      href: '/help#upload',
      label: 'হেল্প সেন্টারে আপলোড নির্দেশিকা দেখুন',
    },
  },
  {
    id: 'data-privacy',
    question: 'আমাদের কমার্শিয়াল ইনভয়েস ও এলসি কি AI মডেল ট্রেনিংয়ে ব্যবহৃত হয়?',
    answer:
      'না। প্রোডাকশন সিস্টেম পেইড Gemini API টিয়ারে চলে এবং প্রতিটি কোম্পানির ডেটা PostgreSQL Row-Level Security (RLS) ও 5 মিনিটের সাইনড স্টোরেজ URL দিয়ে আলাদা রাখা হয়। ওয়ার্কস্পেস owner যেকোনো সময় সম্পূর্ণ JSON আর্কাইভ এক্সপোর্ট করতে বা কোম্পানির সব ফাইল ও রেকর্ড স্থায়ীভাবে মুছে ফেলতে পারেন।',
    relatedLink: {
      href: '/privacy',
      label: 'আমাদের গোপনীয়তা নীতি পড়ুন',
    },
  },
  {
    id: 'demo-workspace',
    question: 'কোম্পানি সেটআপ করার আগেই কি ExportOps পরীক্ষা করে দেখা যাবে?',
    answer:
      'হ্যাঁ। সাইন-ইন পেজ থেকে ইন্টারঅ্যাক্টিভ ডেমো ওয়ার্কস্পেস খুলে নমুনা বাংলাদেশ RMG শিপমেন্ট, রিভিউ স্টুডিওর ফিল্ড হাইলাইটিং, সব 28টি কমপ্লায়েন্স রুল এবং BondIQ-এর এলসি ও UD ট্র্যাকিং সঙ্গে সঙ্গেই দেখতে পারবেন — কোনো ক্রেডিট কার্ড ছাড়াই।',
    relatedLink: {
      href: '/login',
      label: 'ইন্টারঅ্যাক্টিভ ডেমো ওয়ার্কস্পেস খুলুন',
    },
  },
  {
    id: 'pilot-billing',
    question: '30 দিনের ফ্রি পাইলট শেষ হলে কী হয়, এবং পেমেন্ট কীভাবে করব?',
    answer:
      '30 দিনের ফ্রি পাইলটে 20টি শিপমেন্ট, 100টি ডকুমেন্ট এবং 3টি সিট থাকে। 30 দিন পর আপগ্রেড না করলে ওয়ার্কস্পেস রিড-অনলি মোডে চলে যায়, যাতে আপনার সব রেকর্ড নিরাপদ ও এক্সপোর্টযোগ্য থাকে। পেইড প্ল্যান (Starter ও Growth) SSLCommerz-এর মাধ্যমে অনলাইনে অথবা BDT বা USD-তে A4 প্রোফর্মা ইনভয়েসের (ব্যাংক ট্রান্সফার বা bKash) মাধ্যমে পরিশোধ করা যায়।',
    relatedLink: {
      href: '/pricing',
      label: 'প্ল্যান এবং BDT / USD প্রাইসিং তুলনা করুন',
    },
  },
  {
    id: 'rules-documents',
    question: 'ExportOps কোন ডকুমেন্ট এবং কোন রুলগুলো যাচাই করে?',
    answer:
      'ExportOps 28টি নির্ধারিত রুল (R01–R28)-এ কমার্শিয়াল ইনভয়েস, প্যাকিং লিস্ট, এলসি (LC), বিল অব লেডিং (B/L) ও ইউটিলাইজেশন ডিক্লারেশন (UD) যাচাই করে। টিম ফিল্ডগুলো নিশ্চিত করার পর রুল ইঞ্জিন মুদ্রা ও টলারেন্সসহ এলসি সীমা, মোট এলসি ব্যবহার, মেয়াদ ও সর্বশেষ শিপমেন্টের তারিখ, বায়ার ও বেনিফিশিয়ারি নাম, PO ও এলসি নম্বর, পরিমাণ, কার্টন যোগফল, গ্রস ও নেট ওজন, B/L অন-বোর্ড তারিখ ও বন্দর এবং UD বৈধতা পরীক্ষা করে।',
    relatedLink: {
      href: '/help#rules',
      label: 'R01–R28 রুল ক্যাটালগ দেখুন',
    },
  },
  {
    id: 'team-access',
    question: 'আমাদের কোম্পানির কে কে ডকুমেন্ট দেখতে পারবেন?',
    answer:
      'শুধুমাত্র আপনার কোম্পানির ওয়ার্কস্পেসে আমন্ত্রিত টিম সদস্যরা। প্রতিটি ডেটাবেস টেবিল এবং প্রাইভেট স্টোরেজ বাকেট PostgreSQL Row-Level Security (RLS) দিয়ে company_id অনুযায়ী আলাদা থাকে, আর মূল ফাইল 5 মিনিটের সাইনড URL দিয়ে খোলে। তিনটি রোল অনুমতি নিয়ন্ত্রণ করে — owner (বিলিং, সেটিংস ও কোম্পানি মুছে ফেলা), admin (সদস্য আমন্ত্রণ ও ডেটা মুছে ফেলা) এবং member (আপলোড, রিভিউ নিশ্চিত করা ও গরমিল সমাধান) — আর প্রতিটি কার্যক্রম অডিট লগে সংরক্ষিত হয়।',
    relatedLink: {
      href: '/privacy',
      label: 'নিরাপত্তা ও গোপনীয়তা নীতি দেখুন',
    },
  },
  {
    id: 'bondiq-tracking',
    question: 'ExportOps কি এলসি, UD এবং বন্ড ব্যালেন্স ট্র্যাক করে?',
    answer:
      'হ্যাঁ। BondIQ প্রতিটি এলসির সাথে যুক্ত নিশ্চিতকৃত কমার্শিয়াল ইনভয়েস থেকে প্লাস/মাইনাস টলারেন্সসহ লাইভ এলসি ব্যালেন্স হিসাব করে এবং UD, ব্যাক-টু-ব্যাক এলসি ও বন্ড লাইসেন্সের ব্যবহার রেজিস্টার রাখে। এলসি মেয়াদ, সর্বশেষ শিপমেন্টের তারিখ বা বন্ড মেয়াদ শেষ হওয়ার 14, 7, 3, 1 ও 0 দিন আগে এবং বন্ড ব্যালেন্স 10%-এর নিচে নামলে দৈনিক চেক ইন-অ্যাপ, ইংরেজি বা বাংলা ইমেইল ডাইজেস্ট এবং ঐচ্ছিক WhatsApp বিজ্ঞপ্তি পাঠায়।',
    relatedLink: {
      href: '/help#lc-balance',
      label: 'এলসি ও বন্ড ব্যালেন্স যেভাবে হিসাব হয় দেখুন',
    },
  },
] as const;

export function getFaqs(locale: UiLocale): readonly FaqItem[] {
  return locale === 'bn' ? BN_FAQS : EN_FAQS;
}

export const LANDING_FAQS: readonly FaqItem[] = getFaqs('en');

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
