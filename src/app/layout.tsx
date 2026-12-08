import type { Metadata, Viewport } from 'next';
import { RaktSetuProvider } from '@/context/RaktSetuContext';
import './globals.css';

export const metadata: Metadata = {
  title: 'RaktSetu | Real-Time Emergency Blood Bank & Hospital Network',
  description:
    'Mobile-first emergency blood bank inventory, 1-click hospital SOS broadcast, and 60-minute real-time unit reservation lock platform.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0f172a',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <RaktSetuProvider>{children}</RaktSetuProvider>
      </body>
    </html>
  );
}
