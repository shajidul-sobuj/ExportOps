import { notFound } from 'next/navigation';
import UiShowcase from './UiShowcase';

export const metadata = { title: 'UI kit (dev)' };

/** Dev-only gallery of the components/ui primitives, in both themes. Hidden in production builds. */
export default function DevUiPage() {
  if (process.env.NODE_ENV === 'production' && process.env.ENABLE_DEV_UI !== 'true') notFound();
  return <UiShowcase />;
}
