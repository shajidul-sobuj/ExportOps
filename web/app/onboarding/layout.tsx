import { LanguageProvider } from '@/components/domain/LanguageContext';
import { getLocale } from '@/lib/i18n/server';

export default async function OnboardingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getLocale();
  return <LanguageProvider initialLocale={locale}>{children}</LanguageProvider>;
}
