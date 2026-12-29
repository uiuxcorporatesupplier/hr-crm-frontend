'use client';
import { useId, type ReactNode } from 'react';
import styles from './Field.module.css';

interface ControlProps { id: string; className: string; 'aria-invalid': boolean | undefined; 'aria-describedby': string | undefined; required: boolean | undefined }

/** Label, help text and inline error wired to one control. */
export function Field({ label, required, error, help, children }: { label: string; required?: boolean; error?: string; help?: string; children: (props: ControlProps) => ReactNode }) {
  const id = useId();
  const note = error ?? help;
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}{required && <span className={styles.required} aria-hidden> *</span>}</label>
      {children({ id, className: styles.control!, 'aria-invalid': error ? true : undefined, 'aria-describedby': note ? `${id}-note` : undefined, required })}
      {note && <p id={`${id}-note`} className={error ? styles.error : styles.help}>{note}</p>}
    </div>
  );
}
