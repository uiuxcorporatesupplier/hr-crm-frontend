'use client';
import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { IconButton } from './Button';
import styles from './Dialog.module.css';

/** Native <dialog>: focus trapping, Escape and background inertness come from the browser. */
export function Dialog({ open, title, onClose, children, drawer, wide }: { open: boolean; title: string; onClose: () => void; children: ReactNode; drawer?: boolean; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);
  return (
    <dialog ref={ref} aria-labelledby={titleId} className={drawer ? styles.drawer : styles.modal} data-wide={wide || undefined} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      {open && (
        <>
          <header className={styles.header}><h2 id={titleId}>{title}</h2><IconButton icon={X} label="Close" onClick={onClose} /></header>
          <div className={styles.body}>{children}</div>
        </>
      )}
    </dialog>
  );
}
