import { useCallback, useState } from 'react';
import { useFeedback } from '@/context/FeedbackContext';
import { messageOf } from '@/services/api';

/** Runs a mutation, shows the outcome as a toast and exposes a busy flag. Resolves to whether it succeeded. */
export function useAction() {
  const { toast } = useFeedback();
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (work: () => Promise<unknown>, success?: string): Promise<boolean> => {
    setBusy(true);
    try { await work(); if (success) toast(success); return true; } catch (error) { toast(messageOf(error), 'error'); return false; } finally { setBusy(false); }
  }, [toast]);
  return { busy, run };
}
