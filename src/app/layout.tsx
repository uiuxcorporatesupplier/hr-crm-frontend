import type { Metadata, Viewport } from 'next';
import { Poppins } from 'next/font/google';
import type { ReactNode } from 'react';
import { SessionProvider } from '@/context/SessionContext';
import './globals.css';

const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-poppins', display: 'swap' });
export const metadata: Metadata = { title: 'Abior Corporate Suppliers', description: 'Internal HRMS and CRM of Abior Corporate Suppliers', robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: '#ffffff' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en" className={poppins.variable}><body><SessionProvider>{children}</SessionProvider></body></html>;
}
