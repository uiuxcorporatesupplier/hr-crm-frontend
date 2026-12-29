'use client';
import { Download, Trash2, Upload } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Button, IconButton } from '@/components/common/Button';
import { Dialog } from '@/components/common/Dialog';
import { EmptyState, Loaded } from '@/components/common/Display';
import { Field } from '@/components/common/Field';
import { useFeedback } from '@/context/FeedbackContext';
import { useSession } from '@/context/SessionContext';
import { useAction } from '@/hooks/useAction';
import { useApi } from '@/hooks/useApi';
import { api, download, messageOf, upload } from '@/services/api';
import layout from '@/styles/layout.module.css';
import styles from './CandidateDocuments.module.css';

interface Item { id: string; type: string; fileName: string; size: number; uploadedByName: string; createdAt: string }
const TYPES: Record<string, string> = {
  resume: 'Resume / CV', id_proof: 'ID proof', address_proof: 'Address proof', education: 'Education certificate', experience: 'Experience letter',
  offer_letter: 'Offer letter', photo: 'Photo', bank_details: 'Bank details', other: 'Other',
};
const MAX_BYTES = 5 * 1024 * 1024;
const sizeText = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

export function CandidateDocuments({ candidate, onClose }: { candidate: { id: string; title?: string; archived?: boolean }; onClose: () => void }) {
  const path = `/operations/candidates/${candidate.id}/documents`;
  const state = useApi<Item[]>(path);
  const { fmt } = useSession();
  const { confirm, toast } = useFeedback();
  const { busy, run } = useAction();
  const input = useRef<HTMLInputElement>(null);
  const [type, setType] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<{ type?: string; file?: string }>({});
  const [progress, setProgress] = useState<number | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found = { type: type ? undefined : 'Choose the document type.', file: !file ? 'Choose a file.' : file.size > MAX_BYTES ? 'The file must be 5 MB or smaller.' : undefined };
    setErrors(found);
    if (!file || found.type || found.file) return;
    const form = new FormData();
    form.append('type', type);
    form.append('file', file);
    setProgress(0);
    try {
      await upload(path, form, undefined, setProgress);
      toast('Document uploaded.');
      setType(''); setFile(null);
      state.reload();
      if (input.current) input.current.value = '';
    } catch (error) { setErrors({ file: messageOf(error) }); } finally { setProgress(null); }
  };
  const remove = async (d: Item) => {
    if (await confirm({ title: 'Delete document?', message: `${d.fileName} will be deleted permanently.`, confirmLabel: 'Delete', danger: true })) await run(() => api('DELETE', `${path}/${d.id}`), 'Document deleted.');
  };

  return (
    <Dialog open title={`Documents: ${candidate.title ?? 'candidate'}`} onClose={onClose}>
      {!candidate.archived && (
        <form className={styles.form} noValidate onSubmit={submit}>
          <Field label="Document type" required error={errors.type}>
            {(p) => <select {...p} value={type} onChange={(e) => { setType(e.target.value); setErrors((x) => ({ ...x, type: undefined })); }}><option value="">Select…</option>{Object.entries(TYPES).map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select>}
          </Field>
          <Field label="File" required error={errors.file} help="PDF, Word (.docx), JPG, PNG or WebP, up to 5 MB">
            {(p) => <input {...p} ref={input} type="file" accept=".pdf,.docx,.jpg,.jpeg,.png,.webp" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setErrors((x) => ({ ...x, file: undefined })); }} />}
          </Field>
          <Button type="submit" icon={Upload} disabled={state.data?.length===15} busy={progress !== null}>{progress === null ? 'Upload' : progress < 100 ? `Uploading ${progress}%` : 'Saving…'}</Button>
          {state.data?.length===15&&<p role="status">Maximum 15 documents reached for this candidate.</p>}
        </form>
      )}
      <Loaded state={state}>{(rows) => (rows.length ? (
        <ul className={layout.list} aria-label="Candidate documents">
          {rows.map((d) => (
            <li key={d.id}>
              <div className={layout.grow}><strong>{TYPES[d.type] ?? d.type}</strong><small className={styles.name}>{d.fileName} · {sizeText(d.size)}</small><small>{fmt.fullDateTime(d.createdAt)} · {d.uploadedByName}</small></div>
              <div className={styles.actions}><IconButton icon={Download} label={`Download ${d.fileName}`} disabled={busy} onClick={() => void run(() => download(`${path}/${d.id}`))} /><IconButton icon={Trash2} label={`Delete ${d.fileName}`} disabled={busy} onClick={() => void remove(d)} /></div>
            </li>
          ))}
        </ul>
      ) : <EmptyState title="No documents yet" message="Upload the resume, ID proof, certificates or offer letter here." />)}</Loaded>
    </Dialog>
  );
}
