'use client';
import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/common/Button';
import { Field } from '@/components/common/Field';
import { useSession } from '@/context/SessionContext';
import { api } from '@/services/api';
import { changeCurrentPassword, logout } from '@/services/firebase';
import styles from './page.module.css';

export default function ChangePasswordPage() {
  const { refresh, user } = useSession();
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError('');
    if (password.length < 8 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) { setError('Use at least 8 characters with uppercase, lowercase, and a number.'); return; }
    if (password !== confirm) { setError('The passwords do not match.'); return; }
    setBusy(true);
    try {
      await changeCurrentPassword(password);
      await api('POST', '/auth/complete-password-change', {});
      setPassword(''); setConfirm('');
      await refresh();
      router.replace('/');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Password change failed. Please try again.'); setBusy(false); }
  };
  return <main className={styles.page}><section className={styles.card}>
    <p className={styles.eyebrow}>Account security</p><h1>Change your temporary password</h1>
    <p className={styles.intro}>Welcome, {user.displayName}. Choose a new password to continue to your workspace.</p>
    {error && <p className={styles.error} role="alert">{error}</p>}
    <form onSubmit={submit}>
      <Field label="New password" help="At least 8 characters, with uppercase, lowercase, and a number.">{(props) => <input {...props} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />}</Field>
      <Field label="Confirm new password">{(props) => <input {...props} type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />}</Field>
      <div className={styles.actions}><Button type="submit" busy={busy}>Save new password</Button><Button type="button" variant="secondary" onClick={() => void logout()}>Sign out</Button></div>
    </form>
  </section></main>;
}
