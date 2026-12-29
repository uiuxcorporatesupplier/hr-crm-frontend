'use client';
import { useRouter } from 'next/navigation';
import { Suspense, useEffect, type ReactNode } from 'react';
import { accessScope } from '@/store/store';
import { AppShell } from '@/components/layout/AppShell';
import { FullPage } from '@/components/layout/FullPage';
import { FeedbackProvider } from '@/context/FeedbackContext';
import { useSessionState } from '@/context/SessionContext';

export default function AppLayout({ children }: { children: ReactNode }) {
  const { status, session } = useSessionState();
  const router = useRouter();
  useEffect(() => { if (status === 'signed-out') router.replace('/login'); }, [status, router]);
  if (status !== 'ready' || !session) return <FullPage />;
  return <FeedbackProvider key={accessScope(session)}><Suspense><AppShell>{children}</AppShell></Suspense></FeedbackProvider>;
}
