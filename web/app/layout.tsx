import type { Metadata } from 'next';
import {
  Inter,
  JetBrains_Mono,
  Noto_Sans_Bengali,
  Plus_Jakarta_Sans,
} from 'next/font/google';
import './globals.css';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-display',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-mono',
  display: 'swap',
});

const notoSansBengali = Noto_Sans_Bengali({
  subsets: ['bengali'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-bengali',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'ExportOps — RMG Pre-Shipment Document & LC Control',
    template: '%s · ExportOps',
  },
  description:
    'Validate export documents, reconcile bonded fabric, and clear Bangladesh RMG shipments before vessel cut-off.',
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('exportops-theme');if(t==='dark'){document.documentElement.classList.add('dark');}else{document.documentElement.classList.remove('dark');}}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${plusJakartaSans.variable} ${inter.variable} ${jetbrainsMono.variable} ${notoSansBengali.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="font-sans bg-canvas text-ink-1 antialiased min-h-screen selection:bg-[#165144]/15 selection:text-[#165144] dark:selection:bg-[#41B784]/25 dark:selection:text-[#D2E3AA]">
        {children}
      </body>
    </html>
  );
}
