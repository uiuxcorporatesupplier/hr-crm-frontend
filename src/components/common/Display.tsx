import { CircleAlert, Inbox, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { initials } from '@/lib/format';
import { label, tone as toneOf, type Tone } from '@/lib/labels';
import { Button } from './Button';
import styles from './Display.module.css';

export function Badge({ code, text, tone }: { code: string; text?: string; tone?: Tone }) {
  return <span className={`${styles.badge} ${styles[tone ?? toneOf(code)]}`}>{text ?? label(code)}</span>;
}
export function Avatar({ name, size = 34 }: { name: string; size?: number }) {
  return <span className={styles.avatar} style={{ width: size, height: size, fontSize: size * 0.36 }} aria-hidden>{initials(name)}</span>;
}
export function Card({ title, subtitle, action, children, flush }: { title?: string; subtitle?: string; action?: ReactNode; children: ReactNode; flush?: boolean }) {
  return (
    <section className={styles.card}>
      {title && <header className={styles.cardHeader}><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action}</header>}
      <div className={flush ? undefined : styles.cardBody}>{children}</div>
    </section>
  );
}
export function StatCard({ icon: Icon, label: text, value, note, tone = 'accent', href, attention }: { icon: LucideIcon; label: string; value: ReactNode; note?: ReactNode; tone?: Tone; href?: string; /** Highlights the note when someone has to act. */ attention?: boolean }) {
  const body = (
    <>
      <span className={`${styles.statIcon} ${styles[tone]}`}><Icon size={20} aria-hidden /></span>
      <div className={styles.statText}><p className={styles.statLabel}>{text}</p><p className={styles.statValue}>{value}</p>{note && <p className={styles.statNote} data-attention={attention || undefined}>{note}</p>}</div>
    </>
  );
  return href ? <Link href={href} className={styles.stat}>{body}</Link> : <div className={styles.stat}>{body}</div>;
}
export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: ReactNode; children?: ReactNode }) {
  return <div className={styles.pageHeader}><div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{children && <div className={styles.pageActions}>{children}</div>}</div>;
}
export function EmptyState({ title, message, action, icon: Icon = Inbox }: { title: string; message?: string; action?: ReactNode; icon?: LucideIcon }) {
  return <div className={styles.state}><Icon size={28} aria-hidden /><h3>{title}</h3>{message && <p>{message}</p>}{action}</div>;
}
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <div className={styles.state} role="alert"><CircleAlert size={28} aria-hidden /><h3>This could not be loaded</h3><p>{message}</p>{onRetry && <Button variant="secondary" size="sm" onClick={onRetry}>Try again</Button>}</div>;
}
export function Skeleton({ rows = 3, height = 18 }: { rows?: number; height?: number }) {
  return <div className={styles.skeletons} role="status" aria-label="Loading">{Array.from({ length: rows }, (_, i) => <span key={i} className={styles.skeleton} style={{ height, width: `${100 - (i % 3) * 14}%` }} />)}</div>;
}
export function DetailList({ items }: { items: [string, ReactNode][] }) {
  return <dl className={styles.details}>{items.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v === null || v === undefined || v === '' ? '—' : v}</dd></div>)}</dl>;
}
/** Loading, error and empty handling around a list inside a card. */
export function Loaded<T>({ state, children, rows }: { state: { data?: T; error?: string; reload: () => void }; children: (data: T) => ReactNode; rows?: number }) {
  if (state.error) return <ErrorState message={state.error} onRetry={state.reload} />;
  if (state.data === undefined) return <Skeleton rows={rows ?? 4} />;
  return <>{children(state.data)}</>;
}
