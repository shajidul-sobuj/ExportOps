import { cookies } from 'next/headers';
import { createTranslator, LOCALE_COOKIE, parseLocale, type Translator, type UiLocale } from './translations';

/** The visitor's interface language, from the `exportops-lang` cookie (English by default). */
export async function getLocale(): Promise<UiLocale> {
  try {
    const store = await cookies();
    return parseLocale(store.get(LOCALE_COOKIE)?.value);
  } catch {
    return 'en';
  }
}

/** Translator for server components: `const { t, tn } = await getTranslator();` */
export async function getTranslator(): Promise<Translator> {
  return createTranslator(await getLocale());
}
