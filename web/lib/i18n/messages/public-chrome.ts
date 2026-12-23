/** Public footer newsletter and cookie consent bar copy (en + bn, following docs/BN_GLOSSARY.md). */
const en = {
  // Footer newsletter
  'newsletter.compact_heading': 'Email updates',
  'newsletter.compact_body_before': 'Manage your monthly compliance digest above or return to the',
  'newsletter.compact_home_link': 'home page',
  'newsletter.compact_body_after': '.',
  'newsletter.heading': 'Get RMG compliance guides and product updates by email',
  'newsletter.description':
    'Monthly release notes on rules R01–R28, Bangladesh LC & UD checklists, and OCR improvements — once a month. Unsubscribe at any time.',
  'newsletter.email_label': 'Email',
  'newsletter.email_placeholder': 'name@example.com',
  'newsletter.subscribe_button': 'Subscribe',
  'newsletter.sending': 'Sending…',
  'newsletter.consent_label': 'I agree to receive monthly updates by email from {sender}.',
  'newsletter.double_opt_in_before':
    'A confirmation email will follow to complete your sign-up (double opt-in). Read our',
  'newsletter.privacy_policy_link': 'Privacy Policy',
  'newsletter.double_opt_in_after': '.',
  'newsletter.error_email_format': 'Enter an email address (e.g. name@example.com)',
  'newsletter.error_consent_required':
    'Tick the consent box to receive monthly updates by email.',
  'newsletter.error_send_failed':
    'Sending failed. Your email address has been kept — please try sending again.',
  'newsletter.error_network':
    'Sending failed due to a network error. Your address has been kept — you can send again.',
  'newsletter.resend_sent': 'Sent another confirmation email to {email}.',
  'newsletter.pending_heading': 'We have sent a confirmation email',
  'newsletter.pending_sent_prefix': 'Sent to',
  'newsletter.pending_sent_suffix': '.',
  'newsletter.pending_incomplete': 'Your sign-up is not complete yet',
  'newsletter.pending_finish':
    '— click or tap the confirmation button inside that email to finish subscribing.',
  'newsletter.pending_spam_hint':
    'Not in your inbox? Check your spam or junk folder, allow up to 2 minutes, and verify that your email address is spelled correctly.',
  'newsletter.resend_button': 'Resend email',
  'newsletter.correct_email_button': 'Correct email address',

  // Cookie consent bar
  'cookies.settings_button': 'Cookie settings',
  'cookies.heading': 'About cookies',
  'cookies.summary_body':
    'Essential cookies keep sign-in secure. Optional preference and diagnostic cookies stay off unless you accept.',
  'cookies.learn_more': 'Learn more',
  'cookies.reject': 'Reject',
  'cookies.accept': 'Accept',
  'cookies.customize': 'Customize',
  'cookies.customize_heading': 'About cookies — Customize preferences',
  'cookies.customize_body':
    'Choose which optional categories you allow. Anything beyond necessary cookies starts off and is only used if you turn it on.',
  'cookies.back_aria': 'Back to cookie summary',
  'cookies.cat_necessary_title': 'Necessary cookies',
  'cookies.always_on': 'Always on',
  'cookies.cat_necessary_body':
    'Required for Supabase sign-in sessions, active company security, and saving your cookie choice.',
  'cookies.cat_preferences_title': 'Preferences',
  'cookies.cat_preferences_body_before_bn': 'Remembers interface language (English /',
  'cookies.cat_preferences_body_after_bn': ') and Light or Dark theme in your browser.',
  'cookies.cat_analytics_title': 'Diagnostics & analytics',
  'cookies.cat_analytics_body':
    'Optional aggregated error diagnostics (Sentry, excludes document data). No ad trackers are used.',
  'cookies.save_preferences': 'Save preferences',
  'cookies.announce_accepted': 'Cookie preferences saved: all optional cookies accepted.',
  'cookies.announce_rejected':
    'Cookie preferences saved: optional cookies rejected. Only necessary cookies are active.',
  'cookies.announce_custom_none':
    'Cookie preferences saved: only necessary cookies are active.',
  'cookies.announce_custom_preferences':
    'Cookie preferences saved: necessary cookies and preference cookies enabled.',
  'cookies.announce_custom_analytics':
    'Cookie preferences saved: necessary cookies and analytics and diagnostics enabled.',
  'cookies.announce_custom_both':
    'Cookie preferences saved: necessary cookies and preference cookies and analytics and diagnostics enabled.',
} as const;

const bn = {
  // Footer newsletter
  'newsletter.compact_heading': 'ইমেইল আপডেট',
  'newsletter.compact_body_before': 'উপরে মাসিক কমপ্লায়েন্স ডাইজেস্ট পরিচালনা করুন বা',
  'newsletter.compact_home_link': 'হোম পেজে',
  'newsletter.compact_body_after': ' ফিরে যান।',
  'newsletter.heading': 'ইমেইলে RMG কমপ্লায়েন্স গাইড ও প্রোডাক্ট আপডেট পান',
  'newsletter.description':
    'রুল R01–R28-এর মাসিক রিলিজ নোট, বাংলাদেশ LC ও UD চেকলিস্ট এবং OCR উন্নতির খবর — মাসে একবার। যেকোনো সময় আনসাবস্ক্রাইব করা যাবে।',
  'newsletter.email_label': 'ইমেইল',
  'newsletter.email_placeholder': 'যেমন: name@example.com',
  'newsletter.subscribe_button': 'সাবস্ক্রাইব করুন',
  'newsletter.sending': 'পাঠানো হচ্ছে…',
  'newsletter.consent_label': '{sender} থেকে ইমেইলে মাসিক আপডেট পেতে সম্মতি দিচ্ছি।',
  'newsletter.double_opt_in_before':
    'সাইন-আপ সম্পূর্ণ করতে একটি কনফার্মেশন ইমেইল পাঠানো হবে (ডাবল অপ্ট-ইন)। আমাদের',
  'newsletter.privacy_policy_link': 'গোপনীয়তা নীতি',
  'newsletter.double_opt_in_after': ' পড়ুন।',
  'newsletter.error_email_format': 'সঠিক ইমেইল ঠিকানা লিখুন (যেমন: name@example.com)',
  'newsletter.error_consent_required': 'ইমেইলে মাসিক আপডেট পেতে সম্মতির বক্সে টিক দিন।',
  'newsletter.error_send_failed':
    'পাঠানো যায়নি। ইমেইল ঠিকানা রাখা হয়েছে — অনুগ্রহ করে আবার চেষ্টা করুন।',
  'newsletter.error_network':
    'নেটওয়ার্ক ত্রুটির কারণে পাঠানো যায়নি। ইমেইল ঠিকানা রাখা হয়েছে — আবার পাঠাতে পারেন।',
  'newsletter.resend_sent': '{email} ঠিকানায় আরেকটি কনফার্মেশন ইমেইল পাঠানো হয়েছে।',
  'newsletter.pending_heading': 'কনফার্মেশন ইমেইল পাঠানো হয়েছে',
  'newsletter.pending_sent_prefix': 'ইমেইল পাঠানো হয়েছে:',
  'newsletter.pending_sent_suffix': '।',
  'newsletter.pending_incomplete': 'সাইন-আপ এখনো সম্পূর্ণ হয়নি',
  'newsletter.pending_finish':
    '— সাবস্ক্রিপশন সম্পূর্ণ করতে ওই ইমেইলের কনফার্মেশন বাটনে ক্লিক বা ট্যাপ করুন।',
  'newsletter.pending_spam_hint':
    'ইনবক্সে পাননি? স্প্যাম বা জাঙ্ক ফোল্ডার দেখুন, সর্বোচ্চ 2 মিনিট অপেক্ষা করুন এবং ইমেইল ঠিকানার বানান ঠিক আছে কিনা যাচাই করুন।',
  'newsletter.resend_button': 'আবার ইমেইল পাঠান',
  'newsletter.correct_email_button': 'ইমেইল ঠিকানা সংশোধন করুন',

  // Cookie consent bar
  'cookies.settings_button': 'কুকি সেটিংস',
  'cookies.heading': 'কুকিজ সম্পর্কে',
  'cookies.summary_body':
    'প্রয়োজনীয় কুকিজ সাইন-ইন সুরক্ষিত রাখে। গ্রহণ না করা পর্যন্ত ঐচ্ছিক পছন্দ ও ডায়াগনস্টিক কুকিজ বন্ধ থাকে।',
  'cookies.learn_more': 'আরও জানুন',
  'cookies.reject': 'প্রত্যাখ্যান করুন',
  'cookies.accept': 'গ্রহণ করুন',
  'cookies.customize': 'কাস্টমাইজ করুন',
  'cookies.customize_heading': 'কুকিজ সম্পর্কে — পছন্দ কাস্টমাইজ করুন',
  'cookies.customize_body':
    'কোন ঐচ্ছিক বিভাগ অনুমোদন করবেন তা বেছে নিন। প্রয়োজনীয় কুকিজের বাইরে সবকিছু শুরুতে বন্ধ থাকে এবং চালু করলেই কেবল ব্যবহৃত হয়।',
  'cookies.back_aria': 'কুকি সারসংক্ষেপে ফিরে যান',
  'cookies.cat_necessary_title': 'প্রয়োজনীয় কুকিজ',
  'cookies.always_on': 'সর্বদা চালু',
  'cookies.cat_necessary_body':
    'Supabase সাইন-ইন সেশন, সক্রিয় কোম্পানির নিরাপত্তা এবং কুকি পছন্দ সংরক্ষণের জন্য আবশ্যক।',
  'cookies.cat_preferences_title': 'পছন্দসমূহ',
  'cookies.cat_preferences_body_before_bn': 'ব্রাউজারে ইন্টারফেসের ভাষা (English /',
  'cookies.cat_preferences_body_after_bn': ') এবং লাইট বা ডার্ক থিম মনে রাখে।',
  'cookies.cat_analytics_title': 'ডায়াগনস্টিকস ও অ্যানালিটিক্স',
  'cookies.cat_analytics_body':
    'ঐচ্ছিক সম্মিলিত ত্রুটি ডায়াগনস্টিকস (Sentry, ডকুমেন্টের তথ্য বাদে)। কোনো বিজ্ঞাপন ট্র্যাকার ব্যবহৃত হয় না।',
  'cookies.save_preferences': 'পছন্দ সংরক্ষণ করুন',
  'cookies.announce_accepted': 'কুকি পছন্দ সংরক্ষিত হয়েছে: সব ঐচ্ছিক কুকি গৃহীত হয়েছে।',
  'cookies.announce_rejected':
    'কুকি পছন্দ সংরক্ষিত হয়েছে: ঐচ্ছিক কুকি প্রত্যাখ্যান করা হয়েছে। শুধু প্রয়োজনীয় কুকি সক্রিয় আছে।',
  'cookies.announce_custom_none': 'কুকি পছন্দ সংরক্ষিত হয়েছে: শুধু প্রয়োজনীয় কুকি সক্রিয় আছে।',
  'cookies.announce_custom_preferences':
    'কুকি পছন্দ সংরক্ষিত হয়েছে: প্রয়োজনীয় কুকি ও পছন্দ কুকি চালু আছে।',
  'cookies.announce_custom_analytics':
    'কুকি পছন্দ সংরক্ষিত হয়েছে: প্রয়োজনীয় কুকি এবং ডায়াগনস্টিকস ও অ্যানালিটিক্স চালু আছে।',
  'cookies.announce_custom_both':
    'কুকি পছন্দ সংরক্ষিত হয়েছে: প্রয়োজনীয় কুকি, পছন্দ কুকি এবং ডায়াগনস্টিকস ও অ্যানালিটিক্স চালু আছে।',
} satisfies Record<keyof typeof en, string>;

export const publicChromeMessages = { en, bn };
