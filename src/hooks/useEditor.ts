import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';

/** Tracks which record the drawer edits. `?new=1` opens the create form, so quick actions can link straight to it. */
export function useEditor<T>() {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const [record, setRecord] = useState<T | 'new' | null>(params.get('new') ? 'new' : null);
  return {
    record: record === 'new' ? undefined : record ?? undefined, open: record !== null,
    create: () => setRecord('new'), edit: (r: T) => setRecord(r),
    close: () => { setRecord(null); if (params.get('new')) router.replace(path); },
  };
}
