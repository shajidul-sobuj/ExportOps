import { renderEmailLayout } from '@/lib/email/layout';

/**
 * Supabase Auth email templates (password reset, sign-up confirmation, magic
 * link), rendered with the same branded layout as app emails. Supabase cannot
 * know the reader's language, so each template carries English then বাংলা.
 * Generated into supabase/templates/*.html (see tests/email-templates.test.ts);
 * paste them into Supabase Dashboard → Authentication → Email Templates.
 */
const URL_VAR = '{{ .ConfirmationURL }}';

interface Copy {
  heading: string;
  body: string;
  cta: string;
  footer: string;
}

function bilingual(en: Copy, bn: Copy): string {
  const html = renderEmailLayout({
    locale: 'en',
    preheader: `${en.body} · ${bn.body}`,
    heading: `${en.heading} · ${bn.heading}`,
    bodyHtml: `<p style="margin:0 0 10px;">${en.body}</p><p lang="bn" style="margin:0;">${bn.body}</p>`,
    cta: { label: `${en.cta} · ${bn.cta}`, url: '__URL__' },
    footer: `${en.footer} ${bn.footer}`,
  });
  // The URL placeholder must reach Supabase unescaped.
  return html.replaceAll('__URL__', URL_VAR);
}

export const AUTH_TEMPLATES: Record<'recovery' | 'confirmation' | 'magic_link', { subject: string; html: string }> = {
  recovery: {
    subject: 'Reset your ExportOps password · পাসওয়ার্ড রিসেট',
    html: bilingual(
      {
        heading: 'Reset your password',
        body: 'Someone asked to reset the password for your ExportOps account. The link works once and expires in 1 hour.',
        cta: 'Choose a new password',
        footer: 'If you did not ask for this, ignore this email; your password stays the same.',
      },
      {
        heading: 'পাসওয়ার্ড রিসেট',
        body: 'আপনার ExportOps অ্যাকাউন্টের পাসওয়ার্ড রিসেটের অনুরোধ এসেছে। লিংকটি একবারই কাজ করবে এবং 1 ঘণ্টায় মেয়াদ শেষ হবে।',
        cta: 'নতুন পাসওয়ার্ড দিন',
        footer: 'আপনি অনুরোধ না করলে ইমেইলটি উপেক্ষা করুন; পাসওয়ার্ড বদলাবে না।',
      }
    ),
  },
  confirmation: {
    subject: 'Confirm your ExportOps email · ইমেইল নিশ্চিত করুন',
    html: bilingual(
      {
        heading: 'Confirm your email',
        body: 'Welcome to ExportOps. Confirm this address to start your 30-day pilot.',
        cta: 'Confirm email',
        footer: 'If you did not sign up, ignore this email.',
      },
      {
        heading: 'ইমেইল নিশ্চিত করুন',
        body: 'ExportOps-এ স্বাগতম। 30 দিনের পাইলট শুরু করতে এই ঠিকানা নিশ্চিত করুন।',
        cta: 'ইমেইল নিশ্চিত করুন',
        footer: 'আপনি সাইন আপ না করলে ইমেইলটি উপেক্ষা করুন।',
      }
    ),
  },
  magic_link: {
    subject: 'Your ExportOps sign-in link · সাইন-ইন লিংক',
    html: bilingual(
      {
        heading: 'Sign in to ExportOps',
        body: 'Use this link to sign in. It works once and expires in 1 hour.',
        cta: 'Sign in',
        footer: 'If you did not ask for this link, ignore this email.',
      },
      {
        heading: 'ExportOps-এ সাইন ইন',
        body: 'সাইন ইন করতে এই লিংক ব্যবহার করুন। এটি একবারই কাজ করবে এবং 1 ঘণ্টায় মেয়াদ শেষ হবে।',
        cta: 'সাইন ইন',
        footer: 'আপনি এই লিংক না চাইলে ইমেইলটি উপেক্ষা করুন।',
      }
    ),
  },
};
