'use client';
import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/common/Button';
import { Dialog } from '@/components/common/Dialog';
import { Field } from '@/components/common/Field';
import styles from './Feedback.module.css';

interface Toast { id: number; text: string; kind: 'success' | 'error' }
interface ConfirmOptions { title: string; message: string; confirmLabel: string; danger?: boolean; input?: { label: string; required?: boolean } }
type ConfirmResult = { value: string } | null;
interface Feedback { toast: (text: string, kind?: Toast['kind']) => void; confirm: (options: ConfirmOptions) => Promise<ConfirmResult> }
const Context = createContext<Feedback | null>(null);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [question, setQuestion] = useState<ConfirmOptions | null>(null);
  const [value, setValue] = useState('');
  const [missing, setMissing] = useState(false);
  const resolver = useRef<((r: ConfirmResult) => void) | null>(null);
  const nextId = useRef(0);

  const dismiss = (id: number) => setToasts((t) => t.filter((x) => x.id !== id));
  const toast = useCallback((text: string, kind: Toast['kind'] = 'success') => {
    const id = nextId.current++;
    setToasts((t) => [...t.slice(-2), { id, text, kind }]);
    setTimeout(() => dismiss(id), kind === 'error' ? 8000 : 4000);
  }, []);
  const confirm = useCallback((options: ConfirmOptions) => new Promise<ConfirmResult>((resolve) => {
    resolver.current = resolve; setValue(''); setMissing(false); setQuestion(options);
  }), []);
  const answer = (result: ConfirmResult) => { setQuestion(null); resolver.current?.(result); resolver.current = null; };

  return (
    <Context value={useMemo(() => ({ toast, confirm }), [toast, confirm])}>
      {children}
      <Dialog open={question !== null} title={question?.title ?? ''} onClose={() => answer(null)}>
        <form onSubmit={(e) => { e.preventDefault(); if (question?.input?.required && !value.trim()) setMissing(true); else answer({ value: value.trim() }); }}>
          <p className={styles.message}>{question?.message}</p>
          {question?.input && (
            <Field label={question.input.label} required={question.input.required} error={missing && !value.trim() ? 'This is required.' : undefined}>
              {(p) => <textarea {...p} rows={3} maxLength={500} value={value} onChange={(e) => setValue(e.target.value)} />}
            </Field>
          )}
          <div className={styles.actions}>
            <Button variant="secondary" onClick={() => answer(null)}>Cancel</Button>
            <Button type="submit" variant={question?.danger ? 'danger' : 'primary'}>{question?.confirmLabel}</Button>
          </div>
        </form>
      </Dialog>
      <div className={styles.toasts} role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`${styles.toast} ${styles[t.kind]}`}>
            {t.kind === 'success' ? <CircleCheck size={18} aria-hidden /> : <CircleAlert size={18} aria-hidden />}
            <span>{t.text}</span>
            <button type="button" aria-label="Dismiss message" onClick={() => dismiss(t.id)}><X size={16} aria-hidden /></button>
          </div>
        ))}
      </div>
    </Context>
  );
}

export function useFeedback(): Feedback {
  const value = useContext(Context);
  if (!value) throw new Error('FeedbackProvider is missing');
  return value;
}
