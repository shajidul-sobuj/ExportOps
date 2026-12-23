import type { Metadata } from 'next';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource-variable/noto-sans-bengali';
import './globals.css';
import { appUrl } from '@/lib/app-url';

export const metadata: Metadata = {
  title: {
    default: 'ExportOps — RMG Pre-Shipment Document & LC Control',
    template: '%s · ExportOps',
  },
  description:
    'Validate export documents, reconcile bonded fabric, and clear Bangladesh RMG shipments before vessel cut-off.',
  metadataBase: new URL(appUrl()),
  applicationName: 'ExportOps',
  openGraph: {
    type: 'website',
    siteName: 'ExportOps',
    locale: 'en_US',
    alternateLocale: ['bn_BD'],
  },
  twitter: { card: 'summary_large_image' },
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('exportops-theme');if(t==='dark'){document.documentElement.classList.add('dark');}else{document.documentElement.classList.remove('dark');}}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="font-sans bg-canvas text-ink-1 antialiased min-h-screen selection:bg-[#165144]/15 selection:text-[#165144] dark:selection:bg-[#41B784]/25 dark:selection:text-[#D2E3AA]">
        {children}
      </body>
    </html>
  );
}
