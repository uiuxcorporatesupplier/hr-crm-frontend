'use client';
import { Button } from '@/components/common/Button';
import { ErrorState } from '@/components/common/Display';
import { useSessionState } from '@/context/SessionContext';
import { logout } from '@/services/firebase';
import styles from './FullPage.module.css';

/** Shown while the session is being checked, or when the server cannot be reached. */
export function FullPage() {
  const { status, message, refresh } = useSessionState();
  if (status === 'error') return <div className={styles.page}><div><ErrorState message={message ?? 'The server could not be reached.'} onRetry={() => void refresh()} /><Button variant="ghost" onClick={() => void logout()}>Sign out</Button></div></div>;
  return <div className={styles.page} role="status"><span className={styles.spinner} aria-hidden /><span className="sr-only">Loading</span></div>;
}
