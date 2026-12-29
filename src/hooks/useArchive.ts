import { useFeedback } from '@/context/FeedbackContext';
import { api } from '@/services/api';
import { useAction } from './useAction';

/** Confirms, then archives or restores a record. */
export function useArchive(path: string, noun: string, after: () => void) {
  const { confirm } = useFeedback();
  const { run } = useAction();
  return async (record: { id: string; archived?: boolean }, name: string) => {
    if (record.archived) { if (await run(() => api('POST', `${path}/${record.id}/restore`), `${name} restored.`)) after(); return; }
    const ok = await confirm({ title: `Archive ${noun}?`, message: `${name} will be hidden from lists. You can restore it from the archived view.`, confirmLabel: 'Archive', danger: true });
    if (ok && await run(() => api('DELETE', `${path}/${record.id}`), `${name} archived.`)) after();
  };
}
