'use client';
import { X } from 'lucide-react';
import { useState, type ReactNode, type FormEvent } from 'react';
import { useFeedback } from '@/context/FeedbackContext';
import { useSession } from '@/context/SessionContext';
import { ApiRequestError, messageOf } from '@/services/api';
import { Button, IconButton } from './Button';
import { Dialog } from './Dialog';
import { Field } from './Field';
import { RecordPicker } from './RecordPicker';
import styles from './RecordForm.module.css';

export interface FormField {
  name: string;
  label: string;
  type?: 'text' | 'email' | 'tel' | 'password' | 'textarea' | 'select' | 'date' | 'datetime' | 'month' | 'time' | 'money' | 'number' | 'picker';
  required?: boolean;
  options?: { value: string; label: string }[];
  /** For pickers: which records to search. */
  source?: 'customers' | 'leads';
  /** For selects: text of an extra choice that lets the user type a new value. It is submitted as `new:<text>`. */
  custom?: string;
  half?: boolean;
  help?: string;
  max?: number;
  disabled?: boolean;
  visible?: (values: Record<string, string>) => boolean;
}
export const NEW_VALUE = 'new:';
export type FormValues = Record<string, string | number | null>;

interface Props {
  children?: ReactNode;
  title: string;
  fields: FormField[];
  initial?: object;
  submitLabel?: string;
  successMessage: string;
  onClose: () => void;
  onSubmit: (values: FormValues) => Promise<unknown>;
  onSaved?: () => void;
}

/** Side drawer that renders, validates and submits a record. Values are converted to the API's units on submit. */
export function RecordForm({ children, title, fields, initial, submitLabel = 'Save', successMessage, onClose, onSubmit, onSaved }: Props) {
  const { fmt } = useSession();
  const { toast } = useFeedback();
  const source = (initial ?? {}) as Record<string, unknown>;
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(fields.map((f) => {
    const v = source[f.name];
    if (v === null || v === undefined) return [f.name, ''];
    return [f.name, f.type === 'money' ? fmt.toMajor(v as number) : f.type === 'datetime' ? fmt.toLocalInput(v as string) : String(v)];
  })));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const shown = fields.filter((f) => f.visible?.(values) ?? true);

  const validate = () => {
    const found: Record<string, string> = {};
    for (const f of shown) {
      const v = values[f.name]!.trim();
      if (!v) { if (f.required) found[f.name] = `${f.label} is required.`; continue; }
      if (f.custom && v === NEW_VALUE) found[f.name] = `Enter the ${f.label.toLowerCase()} name.`;
      if (f.type === 'email' && !/^\S+@\S+\.\S+$/.test(v)) found[f.name] = 'Enter a valid email address.';
      if (f.type === 'money' && (!/^\d+(\.\d+)?$/.test(v) || (v.split('.')[1]?.length ?? 0) > fmt.digits)) found[f.name] = 'Enter a valid amount.';
      if (f.type === 'number' && !/^\d+$/.test(v)) found[f.name] = 'Enter a whole number.';
    }
    return found;
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const found = validate();
    setErrors(found); setFormError(null);
    if (Object.keys(found).length) { requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()); return; }
    const output: FormValues = {};
    for (const f of shown) {
      if (f.disabled) continue;
      const v = values[f.name]!.trim();
      output[f.name] = v === '' ? null : f.type === 'money' ? fmt.toMinor(v) : f.type === 'number' ? Number(v) : f.type === 'datetime' ? fmt.fromLocalInput(v) : v;
    }
    setBusy(true);
    try {
      await onSubmit(output);
      toast(successMessage);
      onSaved?.();
      onClose();
    } catch (error) {
      if (error instanceof ApiRequestError) setErrors(Object.fromEntries(error.fields.filter((e) => fields.some((f) => f.name === e.field)).map((e) => [e.field, `This ${e.message}.`])));
      setFormError(messageOf(error));
      setBusy(false);
    }
  };

  const set = (name: string, value: string) => { setValues((v) => ({ ...v, [name]: value })); setErrors(({ [name]: _, ...rest }) => rest); };

  return (
    <Dialog open drawer title={title} onClose={onClose}>
      <form noValidate onSubmit={submit} className={styles.form}>
        {formError && <p role="alert" className={styles.alert}>{formError}</p>}
        <div className={styles.grid}>
          {shown.map((f) => (
            <div key={f.name} className={f.half ? styles.half : styles.full}>
              <Field label={f.type === 'money' ? `${f.label} (${fmt.currency})` : f.label} required={f.required} error={errors[f.name]} help={f.help}>
                {(p) => {
                  const common = { ...p, value: values[f.name], disabled: f.disabled, onChange: (e: { target: { value: string } }) => set(f.name, e.target.value) };
                  if (f.type === 'textarea') return <textarea {...common} rows={3} maxLength={f.max ?? 2000} />;
                  if (f.type === 'picker') return <RecordPicker {...p} source={f.source!} value={values[f.name]!} initialLabel={String(source[`${f.name}Label`] ?? '')} onChange={(id) => set(f.name, id)} />;
                  if (f.custom && values[f.name]!.startsWith(NEW_VALUE)) return (
                    <div className={styles.custom}>
                      <input {...common} value={values[f.name]!.slice(NEW_VALUE.length)} onChange={(e) => set(f.name, NEW_VALUE + e.target.value)} placeholder={`Type ${f.label.toLowerCase()} name`} maxLength={f.max ?? 80} autoComplete="off" autoFocus />
                      <IconButton icon={X} label={`Choose ${f.label.toLowerCase()} from the list`} onClick={() => set(f.name, '')} />
                    </div>
                  );
                  if (f.type === 'select') return (
                    <select {...common}>
                      {(!f.required || !values[f.name]) && <option value="">{f.required ? 'Select…' : 'None'}</option>}
                      {f.options!.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      {f.custom && <option value={NEW_VALUE}>{f.custom}</option>}
                    </select>
                  );
                  const type = f.type === 'datetime' ? 'datetime-local' : f.type === 'money' || f.type === 'number' ? 'text' : f.type ?? 'text';
                  return <input {...common} type={type} inputMode={f.type === 'money' ? 'decimal' : f.type === 'number' ? 'numeric' : undefined} maxLength={f.max ?? 200} autoComplete="off" />;
                }}
              </Field>
            </div>
          ))}
        </div>
        {children}
        <footer className={styles.footer}>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" busy={busy}>{submitLabel}</Button>
        </footer>
      </form>
    </Dialog>
  );
}

/** Drops empty optional values, for create endpoints that treat "missing" as "use the default". */
export const withoutEmpty = (values: FormValues) => Object.fromEntries(Object.entries(values).filter(([, v]) => v !== null));
