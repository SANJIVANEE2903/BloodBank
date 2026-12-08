import type { Metadata } from 'next';
import { AccessibilityToolbar } from '@/components/accessibility/AccessibilityToolbar';
import { AiEmergencyDrawer } from '@/components/assistant/AiEmergencyDrawer';
import { ToastContainer } from '@/components/ui/ToastContainer';
import { AccessibilityProvider } from '@/context/AccessibilityContext';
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
        <AccessibilityProvider>
          <LifeLinkProvider>
            {children}
            <AccessibilityToolbar />
            <AiEmergencyDrawer />
            <ToastContainer />
          </LifeLinkProvider>
        </AccessibilityProvider>
      </body>
    </html>
  );
}
