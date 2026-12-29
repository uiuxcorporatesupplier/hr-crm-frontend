import { useEffect, useMemo, useState } from 'react';
import { preferences } from '@/store/preferences';
import { useAppDispatch, useAppSelector } from '@/store/store';
import { useApi } from './useApi';

interface Options { sort: string; filters?: Record<string, string>; fixed?: Record<string, string>; search?: string; limit?: number }

/** Server-side search, filters, sorting and cursor pagination for a list endpoint. */
export function useList<T>(path: string, options: Options) {
  const [search, setSearchText] = useState(options.search ?? '');
  const [term, setTerm] = useState(search);
  const [filters, setFilters] = useState<Record<string, string>>(options.filters ?? {});
  const dispatch = useAppDispatch();
  const savedSort = useAppSelector(s => s.preferences.sorts[path]);
  const [sort, setSortValue] = useState(savedSort ?? options.sort);
  const [archived, setArchivedValue] = useState(false);
  const [cursors, setCursors] = useState<string[]>([]);

  useEffect(() => {
    if (search === term) return;
    const timer = setTimeout(() => { setTerm(search); setCursors([]); }, 300);
    return () => clearTimeout(timer);
  }, [search, term]);

  const fixed = JSON.stringify(options.fixed ?? {});
  const filterQuery = useMemo(() => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...filters, ...(JSON.parse(fixed) as Record<string, string>) })) if (v) q.set(k, v);
    if (term.trim()) q.set('search', term.trim());
    if (archived) q.set('archived', 'true');
    q.set('sort', sort);
    return q.toString();
  }, [filters, fixed, term, archived, sort]);

  const cursor = cursors.at(-1);
  const result = useApi<T[]>(`${path}?${filterQuery}&limit=${options.limit ?? 20}${cursor ? `&cursor=${cursor}` : ''}`);
  const first = () => setCursors([]);
  return {
    ...result, rows: result.data ?? [], total: result.meta?.total ?? 0,
    search, setSearch: setSearchText,
    filters, setFilter: (key: string, value: string) => { setFilters((f) => ({ ...f, [key]: value })); first(); },
    sort, setSort: (value: string) => { setSortValue(value); dispatch(preferences.actions.listSorted({ path, value })); first(); },
    archived, setArchived: (value: boolean) => { setArchivedValue(value); first(); },
    filtered: Boolean(term.trim() || archived || Object.values(filters).some(Boolean)),
    exportQuery: filterQuery,
    page: cursors.length + 1, limit: options.limit ?? 20, hasNext: Boolean(result.meta?.nextCursor),
    next: () => { const n = result.meta?.nextCursor; if (n) setCursors((c) => [...c, n]); },
    previous: () => setCursors((c) => c.slice(0, -1)),
  };
}
export type ListState<T> = ReturnType<typeof useList<T>>;
