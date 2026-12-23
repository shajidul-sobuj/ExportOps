/** Public landing page copy (en + bn, following docs/BN_GLOSSARY.md). */
const en = {
  // Navigation
  'landing.nav_skip': 'Skip to main content',
  'landing.nav_aria': 'Landing navigation',
  'landing.nav_how': 'How it works',
  'landing.nav_bangla_suffix': 'support',
  'landing.nav_pricing': 'Pricing',
  'landing.nav_sign_in': 'Sign in',
  'landing.nav_start_pilot': 'Start free pilot',
  'landing.nav_dashboard': 'Dashboard',
  'landing.nav_admin': 'Admin Portal',
  'landing.nav_open_menu': 'Open menu',
  'landing.nav_close_menu': 'Close menu',
  'landing.nav_sign_in_demo': 'Sign in / Try Demo',

  // Hero
  'landing.hero_eyebrow': 'Pre-shipment compliance · Bangladesh RMG',
  'landing.hero_h1_line1': 'Catch LC errors',
  'landing.hero_h1_line2': 'before the bank does.',
  'landing.hero_sub_before_bn': 'Drop in your Invoice, Packing List, LC, B/L and UD — in English or',
  'landing.hero_sub_after_bn':
    '. AI reads every line, 28 fixed rules check every figure, and nothing goes to the bank until you say so.',
  'landing.hero_cta_pilot': 'Start 30-day free pilot',
  'landing.hero_cta_watch': 'Watch how it works',
  'landing.hero_cta_demo': 'Open live demo',

  // Interactive demo card
  'landing.demo_buyer': 'Buyer',
  'landing.demo_before': 'Before fix',
  'landing.demo_after': 'After fix',
  'landing.demo_toggle_aria': 'Shipment check state',
  'landing.demo_col_reads': '① AI reads · Commercial Invoice',
  'landing.demo_field_seller': 'Seller',
  'landing.demo_field_amount': 'Invoice amount',
  'landing.demo_field_qty_inv': 'Quantity · Invoice',
  'landing.demo_field_qty_pl': 'Quantity · Packing List',
  'landing.demo_caption':
    'Every value links back to where it was read on the page. Nothing is final until you confirm.',
  'landing.demo_col_rules': '② Rules judge · R01–R28',
  'landing.demo_status_issues': '2 issues found',
  'landing.demo_status_ready': 'Bank-ready',
  'landing.demo_r13_title': 'Invoice vs Packing List quantity mismatch',
  'landing.demo_r13_a': 'Invoice 6,000 PCS',
  'landing.demo_r13_b': 'Packing List 5,940 PCS (−60)',
  'landing.demo_r03_title': 'LC utilisation exceeds +5% tolerance',
  'landing.demo_r03_a': 'Cumulative USD 130,000.00',
  'landing.demo_r03_b': 'LC max USD 126,000.00',
  'landing.demo_all_pass': 'All 28 rules pass. Bank pack ready to download.',

  // Film section
  'landing.film_eyebrow': 'The product film',
  'landing.film_h2_prefix': 'From five documents to',
  'landing.film_h2_accent': 'bank-ready.',
  'landing.film_meta_base': 'sound on · captions',
  'landing.film_strip': 'Upload → AI reads → Rules judge → Bank pack',
  'landing.film_aria': 'ExportOps product film',

  // How it works (3 steps)
  'landing.how_h2_main': 'AI reads. Rules judge.',
  'landing.how_h2_muted': 'You decide.',
  'landing.how_step1_title': 'Upload the shipment set',
  'landing.how_step1_body': 'PDF, scan or phone photo. Invoice, Packing List, LC, B/L, UD.',
  'landing.how_step2_title': 'AI drafts every field',
  'landing.how_step2_body': 'Values highlighted on the page. You check and confirm in one screen.',
  'landing.how_step3_title': '28 rules flag mismatches',
  'landing.how_step3_body': 'Same input, same answer — every time. LC, UD and bond balances update.',

  // Bangla showcase
  'landing.bangla_eyebrow_prefix': 'English +',
  'landing.bangla_h2': 'Reads Bangla exactly as printed.',
  'landing.bangla_body':
    'Never translated, never transliterated. Seller names, addresses and UD remarks stay word for word — so they match what the bank sees.',
  'landing.bangla_row_exporter': 'Exporter',
  'landing.bangla_row_address': 'Address',
  'landing.bangla_row_quantity': 'Quantity',

  // Pricing
  'landing.pricing_h2': 'Start free. Pay when it saves you.',
  'landing.pricing_note_usd': 'Prices in USD, billed monthly.',
  'landing.pricing_note_bdt': 'Prices in BDT, billed monthly.',
  'landing.pricing_currency_aria': 'Pricing currency',
  'landing.pricing_free': 'Free',
  'landing.pricing_days': '{days} days',
  'landing.pricing_per_month': '/ month',
  'landing.pricing_custom': 'Custom',
  'landing.pricing_limit_shipments': '{count} shipments / month',
  'landing.pricing_limit_docs': '{count} documents',
  'landing.pricing_limit_seats': '{count} seats',
  'landing.pricing_unlimited_shipments': 'Unlimited shipments',
  'landing.pricing_unlimited_docs': 'Unlimited documents',
  'landing.pricing_unlimited_seats': 'Unlimited seats',
  'landing.pricing_cta_pilot': 'Start pilot',
  'landing.pricing_cta_starter': 'Choose Starter',
  'landing.pricing_cta_growth': 'Choose Growth',
  'landing.pricing_cta_enterprise': 'Talk to us',

  // Final CTA card
  'landing.cta_badge': 'Free 30-day pilot',
  'landing.cta_h2_line1': 'Your next shipment,',
  'landing.cta_h2_line2': 'checked before it ships.',
  'landing.cta_body_before_bn': 'Upload one shipment set and see every mismatch, in English or',
  'landing.cta_body_after_bn': '.',

  // Footer
  'landing.footer_desc_before_bn': 'Pre-shipment compliance for Bangladesh RMG exporters. English &',
  'landing.footer_desc_after_bn':
    'export document verification — AI reads, 28 rules judge, you decide.',
  'landing.footer_col_product': 'Product',
  'landing.footer_link_sample': 'Sample check',
  'landing.footer_link_help': 'Help & guides',
  'landing.footer_link_sitemap': 'Sitemap',
  'landing.footer_col_start': 'Get started',
  'landing.footer_link_talk': 'Talk to us',
  'landing.footer_rights': '© 2026 ExportOps. All rights reserved.',
  'landing.footer_privacy': 'Privacy',
  'landing.footer_terms': 'Terms',
  'landing.footer_cookies': 'Cookies',
  'landing.footer_unsubscribe': 'Unsubscribe',
} as const;

const bn = {
  // Navigation
  'landing.nav_skip': 'মূল কনটেন্টে যান',
  'landing.nav_aria': 'প্রধান নেভিগেশন',
  'landing.nav_how': 'যেভাবে কাজ করে',
  'landing.nav_bangla_suffix': 'সাপোর্ট',
  'landing.nav_pricing': 'প্রাইসিং',
  'landing.nav_sign_in': 'সাইন ইন',
  'landing.nav_start_pilot': 'ফ্রি পাইলট শুরু করুন',
  'landing.nav_dashboard': 'ড্যাশবোর্ড',
  'landing.nav_admin': 'অ্যাডমিন পোর্টাল',
  'landing.nav_open_menu': 'মেনু খুলুন',
  'landing.nav_close_menu': 'মেনু বন্ধ করুন',
  'landing.nav_sign_in_demo': 'সাইন ইন / ডেমো দেখুন',

  // Hero
  'landing.hero_eyebrow': 'প্রি-শিপমেন্ট কমপ্লায়েন্স · বাংলাদেশ RMG',
  'landing.hero_h1_line1': 'এলসি ত্রুটি ধরুন',
  'landing.hero_h1_line2': 'ব্যাংকের আগেই।',
  'landing.hero_sub_before_bn':
    'আপনার কমার্শিয়াল ইনভয়েস, প্যাকিং লিস্ট, এলসি, B/L ও UD আপলোড করুন — ইংরেজি বা',
  'landing.hero_sub_after_bn':
    'ভাষায়। AI প্রতিটি লাইন পড়ে, 28টি নির্ধারিত রুল প্রতিটি সংখ্যা যাচাই করে, আর নিশ্চিত না করা পর্যন্ত কোনো ডকুমেন্ট ব্যাংকে যায় না।',
  'landing.hero_cta_pilot': '30 দিনের ফ্রি পাইলট শুরু করুন',
  'landing.hero_cta_watch': 'যেভাবে কাজ করে দেখুন',
  'landing.hero_cta_demo': 'লাইভ ডেমো খুলুন',

  // Interactive demo card
  'landing.demo_buyer': 'বায়ার',
  'landing.demo_before': 'সংশোধনের আগে',
  'landing.demo_after': 'সংশোধনের পরে',
  'landing.demo_toggle_aria': 'শিপমেন্ট যাচাইয়ের অবস্থা',
  'landing.demo_col_reads': '① AI পড়ে · কমার্শিয়াল ইনভয়েস',
  'landing.demo_field_seller': 'বিক্রেতা',
  'landing.demo_field_amount': 'ইনভয়েস মূল্য',
  'landing.demo_field_qty_inv': 'পরিমাণ · ইনভয়েস',
  'landing.demo_field_qty_pl': 'পরিমাণ · প্যাকিং লিস্ট',
  'landing.demo_caption':
    'প্রতিটি মান মূল পেজের অংশের সাথে যুক্ত থাকে। নিশ্চিত না করা পর্যন্ত কোনো তথ্য চূড়ান্ত হয় না।',
  'landing.demo_col_rules': '② রুল যাচাই · R01–R28',
  'landing.demo_status_issues': '2টি গরমিল পাওয়া গেছে',
  'landing.demo_status_ready': 'ব্যাংক-রেডি',
  'landing.demo_r13_title': 'ইনভয়েস ও প্যাকিং লিস্টের পরিমাণে গরমিল',
  'landing.demo_r13_a': 'ইনভয়েস 6,000 PCS',
  'landing.demo_r13_b': 'প্যাকিং লিস্ট 5,940 PCS (−60)',
  'landing.demo_r03_title': 'এলসি ব্যবহার +5% টলারেন্স অতিক্রম করেছে',
  'landing.demo_r03_a': 'মোট ব্যবহার USD 130,000.00',
  'landing.demo_r03_b': 'এলসি সীমা USD 126,000.00',
  'landing.demo_all_pass': 'সব 28টি রুল পাস করেছে। ব্যাংক প্যাক ডাউনলোডের জন্য প্রস্তুত।',

  // Film section
  'landing.film_eyebrow': 'প্রোডাক্ট ফিল্ম',
  'landing.film_h2_prefix': 'পাঁচটি ডকুমেন্ট থেকে',
  'landing.film_h2_accent': 'ব্যাংক-রেডি।',
  'landing.film_meta_base': 'সাউন্ড অন · ক্যাপশন',
  'landing.film_strip': 'আপলোড → AI পড়ে → রুল যাচাই → ব্যাংক প্যাক',
  'landing.film_aria': 'ExportOps প্রোডাক্ট ফিল্ম',

  // How it works (3 steps)
  'landing.how_h2_main': 'AI পড়ে। রুল যাচাই করে।',
  'landing.how_h2_muted': 'সিদ্ধান্ত আপনার।',
  'landing.how_step1_title': 'শিপমেন্ট সেট আপলোড করুন',
  'landing.how_step1_body': 'PDF, স্ক্যান বা ফোনের ছবি। কমার্শিয়াল ইনভয়েস, প্যাকিং লিস্ট, এলসি, B/L ও UD।',
  'landing.how_step2_title': 'AI প্রতিটি ফিল্ড খসড়া করে',
  'landing.how_step2_body': 'মূল পেজে মান হাইলাইট করা থাকে। এক স্ক্রিনেই রিভিউ করে নিশ্চিত করুন।',
  'landing.how_step3_title': '28টি রুল গরমিল চিহ্নিত করে',
  'landing.how_step3_body':
    'একই ইনপুটে প্রতিবারই একই নির্ভুল ফলাফল। এলসি, UD ও বন্ড ব্যালেন্স আপডেট হয়।',

  // Bangla showcase
  'landing.bangla_eyebrow_prefix': 'ইংরেজি +',
  'landing.bangla_h2': 'বাংলা যেমন ছাপা আছে তেমনই পড়ে।',
  'landing.bangla_body':
    'কখনই অনুবাদ বা রূপান্তর করা হয় না। বিক্রেতার নাম, ঠিকানা ও UD মন্তব্য হুবহু অক্ষত থাকে — যাতে ব্যাংকের কপির সাথে সম্পূর্ণ মিলে যায়।',
  'landing.bangla_row_exporter': 'রপ্তানিকারক',
  'landing.bangla_row_address': 'ঠিকানা',
  'landing.bangla_row_quantity': 'পরিমাণ',

  // Pricing
  'landing.pricing_h2': 'ফ্রি শুরু করুন। সাশ্রয় হলে পেমেন্ট করুন।',
  'landing.pricing_note_usd': 'মূল্য USD-তে, মাসিক বিলিং।',
  'landing.pricing_note_bdt': 'মূল্য BDT-তে, মাসিক বিলিং।',
  'landing.pricing_currency_aria': 'মূল্যের মুদ্রা',
  'landing.pricing_free': 'ফ্রি',
  'landing.pricing_days': '{days} দিন',
  'landing.pricing_per_month': '/ মাস',
  'landing.pricing_custom': 'কাস্টম',
  'landing.pricing_limit_shipments': '{count}টি শিপমেন্ট / মাস',
  'landing.pricing_limit_docs': '{count}টি ডকুমেন্ট',
  'landing.pricing_limit_seats': '{count}টি সিট',
  'landing.pricing_unlimited_shipments': 'আনলিমিটেড শিপমেন্ট',
  'landing.pricing_unlimited_docs': 'আনলিমিটেড ডকুমেন্ট',
  'landing.pricing_unlimited_seats': 'আনলিমিটেড সিট',
  'landing.pricing_cta_pilot': 'পাইলট শুরু করুন',
  'landing.pricing_cta_starter': 'Starter বেছে নিন',
  'landing.pricing_cta_growth': 'Growth বেছে নিন',
  'landing.pricing_cta_enterprise': 'আমাদের সাথে কথা বলুন',

  // Final CTA card
  'landing.cta_badge': '30 দিনের ফ্রি পাইলট',
  'landing.cta_h2_line1': 'পরবর্তী শিপমেন্ট,',
  'landing.cta_h2_line2': 'জাহাজে ওঠার আগেই যাচাই।',
  'landing.cta_body_before_bn': 'একটি শিপমেন্ট সেট আপলোড করে প্রতিটি গরমিল দেখুন, ইংরেজি বা',
  'landing.cta_body_after_bn': 'ভাষায়।',

  // Footer
  'landing.footer_desc_before_bn': 'বাংলাদেশ RMG রপ্তানিকারকদের জন্য প্রি-শিপমেন্ট কমপ্লায়েন্স। ইংরেজি ও',
  'landing.footer_desc_after_bn':
    'এক্সপোর্ট ডকুমেন্ট যাচাই — AI পড়ে, 28টি রুল যাচাই করে, সিদ্ধান্ত আপনার।',
  'landing.footer_col_product': 'প্রোডাক্ট',
  'landing.footer_link_sample': 'নমুনা যাচাই',
  'landing.footer_link_help': 'সহায়তা ও গাইড',
  'landing.footer_link_sitemap': 'সাইটম্যাপ',
  'landing.footer_col_start': 'শুরু করুন',
  'landing.footer_link_talk': 'আমাদের সাথে কথা বলুন',
  'landing.footer_rights': '© 2026 ExportOps। সর্বস্বত্ব সংরক্ষিত।',
  'landing.footer_privacy': 'প্রাইভেসি',
  'landing.footer_terms': 'শর্তাবলি',
  'landing.footer_cookies': 'কুকিজ',
  'landing.footer_unsubscribe': 'আনসাবস্ক্রাইব',
} satisfies Record<keyof typeof en, string>;

export const landingMessages = { en, bn };
