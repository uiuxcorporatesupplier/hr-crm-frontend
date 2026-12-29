'use client';
import { ArrowLeft, ChartNoAxesColumn, CircleAlert, Eye, EyeOff, LockKeyhole, MailCheck, UserRound, UsersRound } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { Button, IconButton } from '@/components/common/Button';
import { Field } from '@/components/common/Field';
import { useSessionState } from '@/context/SessionContext';
import { COMPANY_NAME, DEFAULT_LOGO } from '@/lib/brand';
import { getBranding } from '@/services/api';
import { authMessage, login, requestPasswordReset } from '@/services/firebase';
import styles from './login.module.css';

export default function LoginPage() {
  const { status, message, clearMessage } = useSessionState();
  const router = useRouter();
  const [brand, setBrand] = useState<{ companyName: string; logo: string | null } | null>(null);
  const [mode, setMode] = useState<'login' | 'reset' | 'sent'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void getBranding(controller.signal).then(setBrand, () => undefined);
    return () => controller.abort();
  }, []);
  useEffect(() => { if (status === 'ready') router.replace('/'); if (status === 'signed-out') setBusy(false); }, [status, router]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    clearMessage();
    if (mode === 'reset' && !/^\S+@\S+\.\S+$/.test(email.trim())) { setError('Enter a valid email address.'); return; }
    if (mode === 'login' && !email.trim()) { setError('Enter your email address or login ID.'); return; }
    if (mode === 'login' && !password) { setError('Enter your password.'); return; }
    setBusy(true); setError(null);
    try {
      if (mode === 'login') { await login(email, password); return; } // Stays busy until the session has loaded.
      await requestPasswordReset(email).catch((e: { code?: string }) => { if (e.code !== 'auth/user-not-found') throw e; }); // Never reveal which addresses have accounts.
      setMode('sent'); setBusy(false);
    } catch (e) { setError(authMessage(e)); setBusy(false); }
  };
  const change = (next: 'login' | 'reset') => { setMode(next); setError(null); clearMessage(); };
  const problem = error ?? message;

  return (
    <main className={styles.page}>
      <section className={styles.panel} aria-label="About this workspace">
        <div className={styles.brand}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a data URL or a small SVG */}
          <img src={brand?.logo ?? DEFAULT_LOGO} alt="" />
          <p>{brand?.companyName ?? COMPANY_NAME}</p>
        </div>
        <div className={styles.pitch}>
          <h2>Your people and your customers, in one place.</h2>
          <ul>
            <li><UsersRound size={20} aria-hidden /><div><strong>HRMS</strong><span>Employees, attendance, leave and payroll</span></div></li>
            <li><ChartNoAxesColumn size={20} aria-hidden /><div><strong>CRM</strong><span>Leads, customers, deals and follow&#8209;ups</span></div></li>
          </ul>
        </div>
      </section>
      <div className={styles.side}><Link href="/" className={styles.home}><ArrowLeft size={18} aria-hidden />Back to home</Link><div className={styles.card}>
        {mode === 'sent' ? (
          <div className={styles.sent}><MailCheck size={32} aria-hidden /><h1>Check your email</h1><p>If {email.trim()} has an account, a link to choose a new password is on its way.</p><Button variant="secondary" icon={ArrowLeft} onClick={() => change('login')}>Back to sign in</Button></div>
        ) : (
          <form noValidate onSubmit={submit}>
            <h1>{mode === 'login' ? 'Welcome back' : 'Reset your password'}</h1>
            <p className={styles.intro}>{mode === 'login' ? 'Sign in to continue to your workspace.' : 'Enter your email address and we will send you a link.'}</p>
            {problem && <p role="alert" className={styles.alert}><CircleAlert size={18} aria-hidden />{problem}</p>}
            <Field label={mode === 'login' ? 'Email address or Login ID' : 'Email address'}>{(p) => <div className={styles.input}><UserRound size={18} aria-hidden /><input {...p} type={mode === 'login' ? 'text' : 'email'} autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus /></div>}</Field>
            {mode === 'login' && (
              <Field label="Password">{(p) => <div className={`${styles.input} ${styles.password}`}><LockKeyhole size={18} aria-hidden /><input {...p} type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /><IconButton icon={show ? EyeOff : Eye} label={show ? 'Hide password' : 'Show password'} onClick={() => setShow((s) => !s)} /></div>}</Field>
            )}
            <Button type="submit" busy={busy}>{mode === 'login' ? 'Sign in' : 'Send reset link'}</Button>
            <button type="button" className={styles.link} onClick={() => change(mode === 'login' ? 'reset' : 'login')}>{mode === 'login' ? 'Forgot password?' : 'Back to sign in'}</button>
          </form>
        )}
        <p className={styles.note}>Accounts are created by your company administrator.</p>
      </div></div>
    </main>
  );
}
