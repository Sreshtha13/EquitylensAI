import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { QueryProvider } from '@/components/providers/QueryProvider';
import { AuthProvider } from '@/components/providers/AuthProvider';
import { UserPreferencesEffects } from '@/components/providers/UserPreferencesEffects';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'EquityLensAI',
  description: 'AI-powered market intelligence and equity research platform',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans" suppressHydrationWarning>
        <QueryProvider>
          <AuthProvider>
            <UserPreferencesEffects />
            <div className="app-shell flex min-h-screen flex-col">
              <SiteHeader />
              {children}
              <SiteFooter />
            </div>
          </AuthProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
