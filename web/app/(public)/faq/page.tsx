import type { Metadata } from 'next';
import FaqAccordion from '@/components/public/FaqAccordion';
import { buildFaqJsonLd, getFaqs } from '@/lib/faq-data';
import { getLocale } from '@/lib/i18n/server';
import { createTranslator } from '@/lib/i18n/translations';
import { siteValue } from '@/lib/site-config';

export const metadata: Metadata = {
  title: 'FAQ',
  description:
    'Frequently asked questions about ExportOps pre-shipment LC compliance checks (R01–R28), English and Bengali OCR, BondIQ tracking, security, and plans.',
  alternates: { canonical: '/faq' },
};

const KICKER = 'font-mono text-xs tracking-[2px] text-sage uppercase';
const ACCENT = 'font-serif-accent italic font-normal text-brand tracking-[-0.5px]';

export default async function FaqPage() {
  const locale = await getLocale();
  const { t } = createTranslator(locale);
  const faqs = getFaqs(locale);
  const jsonLd = buildFaqJsonLd(faqs);
  const supportEmail = siteValue('supportEmail');
  const bn = locale === 'bn' ? 'font-bengali leading-relaxed' : '';

  return (
    <div className="max-w-[1200px] mx-auto px-5 sm:px-10 pt-14 sm:pt-[72px] pb-20 sm:pb-24">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />

      {/* Header */}
      <header className="max-w-[780px] space-y-5">
        <div className={`${KICKER} ${bn}`}>{t('faq.page_kicker')}</div>
        <h1
          className={`font-grotesk font-bold text-[clamp(38px,5.6vw,64px)] leading-[1.04] tracking-[-1.5px] text-ink-1 ${bn}`}
        >
          {t('faq.page_h1_line1')}
          <br />
          <span className={`${ACCENT} text-[1.08em]`}>{t('faq.page_h1_accent')}</span>
        </h1>
        <p className={`text-base sm:text-lg leading-[1.65] text-ink-2 max-w-[640px] ${bn}`}>
          {t('faq.page_lead')}
        </p>
      </header>

      {/* Full FAQ accordion (all closed except first) */}
      <section aria-label={t('faq.page_kicker')} className="mt-12 sm:mt-14">
        <FaqAccordion
          items={faqs}
          showHeader={false}
          showFooter={true}
          supportEmail={supportEmail}
          defaultOpenIds={faqs.length > 0 ? [faqs[0].id] : []}
          maxWidthClass="max-w-none"
        />
      </section>
    </div>
  );
}
