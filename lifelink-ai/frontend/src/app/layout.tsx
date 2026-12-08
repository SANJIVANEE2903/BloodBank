import type { Metadata } from 'next';
import { AiEmergencyDrawer } from '@/components/assistant/AiEmergencyDrawer';
import { ToastContainer } from '@/components/ui/ToastContainer';
import { LifeLinkProvider } from '@/context/LifeLinkContext';
import './globals.css';

export const metadata: Metadata = {
  title: 'LifeLink AI — Connecting Lives Through Intelligent Blood Donation',
  description:
    'AI-powered emergency blood donation, smart donor matching, blood bank inventory, demand prediction, and hospital coordination ecosystem.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">
        <LifeLinkProvider>
          {children}
          <AiEmergencyDrawer />
          <ToastContainer />
        </LifeLinkProvider>
      </body>
    </html>
  );
}
