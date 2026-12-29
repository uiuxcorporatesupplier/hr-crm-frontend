import { Archive, ArchiveRestore, Eye, Pencil, Trash2, UserX, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import styles from './Button.module.css';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
interface Common { variant?: Variant; size?: 'sm' | 'md'; icon?: LucideIcon; children: ReactNode }
const cls = (variant: Variant, size: string) => `${styles.button} ${styles[variant]} ${size === 'sm' ? styles.sm : ''}`;

export function Button({ variant = 'primary', size = 'md', icon: Icon, busy, children, disabled, type = 'button', ...rest }: Common & { busy?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...rest} type={type} disabled={disabled || busy} aria-busy={busy || undefined} className={cls(variant, size)}>{busy ? <span className={styles.spinner} aria-hidden /> : Icon && <Icon size={16} aria-hidden />}{children}</button>;
}
export function LinkButton({ variant = 'primary', size = 'md', icon: Icon, children, href }: Common & { href: string }) {
  return <Link href={href} className={cls(variant, size)}>{Icon && <Icon size={16} aria-hidden />}{children}</Link>;
}
/** Row buttons get a background colour by what they do, the same in every list. */
const KIND = new Map<LucideIcon, string>([[Eye, 'view'], [Pencil, 'edit'], [Archive, 'archive'], [ArchiveRestore, 'restore'], [Trash2, 'remove'], [UserX, 'remove']]);
export function IconButton({ icon: Icon, label, tone, ...rest }: { icon: LucideIcon; label: string; tone?: 'approve' | 'reject' } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...rest} aria-label={label} title={label} data-tone={tone} data-kind={KIND.get(Icon)} className={`${styles.icon} ${tone ? styles[tone] : ''}`}><Icon size={17} aria-hidden /></button>;
}
