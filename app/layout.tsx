import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import '@fontsource-variable/inter';
import '@fontsource-variable/plus-jakarta-sans';
import './globals.css';
import { Toaster } from 'sonner';

export const metadata: Metadata = {
  title: { default: 'Migration Tracker · Global Teams AI', template: '%s · GTeams Tracker' },
  description: 'Internal project tracker for the gteams.ai → v2 website migration.',
  robots: { index: false, follow: false, nocache: true },
};
export const viewport: Viewport = { themeColor: '#0b2540' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await headers(); // force dynamic rendering so the CSP nonce is applied to every script
  return (
    <html lang="en">
      <body>
        {children}
        <Toaster position="bottom-right" richColors closeButton toastOptions={{ className: 'font-sans' }} />
      </body>
    </html>
  );
}
