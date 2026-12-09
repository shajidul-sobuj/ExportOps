import type { Metadata } from 'next';
import './globals.css';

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
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="bg-canvas text-ink-1 antialiased min-h-screen selection:bg-emerald-500/25 selection:text-emerald-900 dark:selection:text-emerald-200">
        {children}
      </body>
    </html>
  );
}
