import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import '@fontsource-variable/inter';
import '@fontsource-variable/plus-jakarta-sans';
import './globals.css';
import { Toaster } from 'sonner';
import { THEME_SCRIPT } from '@/components/theme';

export const metadata: Metadata = {
  title: { default: 'Project Tracker · Global Teams AI', template: '%s · GTeams Tracker' },
  description: 'Internal project tracker for Global Teams AI.',
  robots: { index: false, follow: false, nocache: true },
};
export const viewport: Viewport = { themeColor: '#0b2540' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get('x-nonce') ?? undefined; // dynamic rendering so the CSP nonce applies to every script
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        {children}
        <Toaster position="bottom-right" richColors closeButton toastOptions={{ className: 'font-sans' }} />
      </body>
    </html>
  );
}
