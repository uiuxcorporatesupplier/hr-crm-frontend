'use client';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, Download, Search } from 'lucide-react';
import { type ReactNode } from 'react';
import { useAction } from '@/hooks/useAction';
import type { ListState } from '@/hooks/useList';
import { download } from '@/services/api';
import { Button, IconButton } from './Button';
import { EmptyState, ErrorState } from './Display';
import styles from './DataTable.module.css';

export interface Column<T> { header: string; render: (row: T) => ReactNode; sort?: string; align?: 'right'; secondary?: boolean }
export interface FilterDef { key: string; label: string; options: { value: string; label: string }[] }

interface Props<T extends { id: string }> {
  list: ListState<T>;
  columns: Column<T>[];
  label: string;
  searchPlaceholder?: string;
  filters?: FilterDef[];
  archivable?: boolean;
  exportPath?: string;
  empty: { title: string; message?: string; action?: ReactNode };
  actions?: (row: T) => ReactNode;
  toolbar?: ReactNode;
  selection?: { selected: Set<string>; onChange: (ids: Set<string>) => void; bar: ReactNode };
}

export function DataTable<T extends { id: string }>({ list, columns, label, searchPlaceholder, filters = [], archivable, exportPath, empty, actions, toolbar, selection }: Props<T>) {
  const { busy, run } = useAction();
  const [sortKey, sortDir] = list.sort.split(':');
  const from = (list.page - 1) * list.limit + 1;
  const span = columns.length + (actions ? 1 : 0) + (selection ? 1 : 0);
  const allSelected = Boolean(selection && list.rows.length && list.rows.every((r) => selection.selected.has(r.id)));
  const toggle = (id: string) => { const next = new Set(selection!.selected); if (!next.delete(id)) next.add(id); selection!.onChange(next); };

  return (
    <div className={styles.wrap}>
      <div className={styles.toolbar}>
        {searchPlaceholder && (
          <label className={styles.search}><Search size={16} aria-hidden /><span className="sr-only">Search {label}</span>
            <input type="search" value={list.search} placeholder={searchPlaceholder} maxLength={60} onChange={(e) => list.setSearch(e.target.value)} />
          </label>
        )}
        {filters.map((f) => (
          <select key={f.key} aria-label={`Filter by ${f.label.toLowerCase()}`} value={list.filters[f.key] ?? ''} onChange={(e) => list.setFilter(f.key, e.target.value)}>
            <option value="">{f.label}: all</option>
            {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        ))}
        {archivable && <label className={styles.check}><input type="checkbox" checked={list.archived} onChange={(e) => list.setArchived(e.target.checked)} /> Archived</label>}
        <div className={styles.right}>
          {toolbar}
          {exportPath && <Button variant="secondary" size="sm" icon={Download} busy={busy} onClick={() => run(() => download(`${exportPath}?${list.exportQuery}`))}>Export CSV</Button>}
        </div>
      </div>
      {selection && selection.selected.size > 0 && <div className={styles.bulk}><span>{selection.selected.size} selected</span>{selection.bar}<Button variant="ghost" size="sm" onClick={() => selection.onChange(new Set())}>Clear</Button></div>}
      {list.error ? <ErrorState message={list.error} onRetry={list.reload} /> : (
        <div className={styles.scroll} aria-busy={list.busy}>
          <table>
            <caption className="sr-only">{label}</caption>
            <thead><tr>
              {selection && <th className={styles.tick}><input type="checkbox" aria-label="Select all rows on this page" checked={allSelected} onChange={() => selection.onChange(allSelected ? new Set() : new Set(list.rows.map((r) => r.id)))} /></th>}
              {columns.map((c) => {
                const active = c.sort === sortKey;
                const Icon = active ? (sortDir === 'asc' ? ArrowUp : ArrowDown) : ChevronsUpDown;
                return (
                  <th key={c.header} className={`${c.align ? styles.alignRight : ''} ${c.secondary ? styles.secondary : ''}`} aria-sort={active ? (sortDir === 'asc' ? 'ascending' : 'descending') : undefined}>
                    {c.sort ? <button type="button" onClick={() => list.setSort(`${c.sort}:${active && sortDir === 'asc' ? 'desc' : 'asc'}`)}>{c.header}<Icon size={14} aria-hidden /></button> : c.header}
                  </th>
                );
              })}
              {actions && <th className={styles.alignRight}><span className="sr-only">Actions</span></th>}
            </tr></thead>
            <tbody>
              {list.loading && Array.from({ length: 6 }, (_, i) => <tr key={i}>{Array.from({ length: span }, (_x, j) => <td key={j}><span className={styles.skeleton} /></td>)}</tr>)}
              {!list.loading && list.rows.map((row) => (
                <tr key={row.id}>
                  {selection && <td className={styles.tick}><input type="checkbox" aria-label="Select row" checked={selection.selected.has(row.id)} onChange={() => toggle(row.id)} /></td>}
                  {columns.map((c) => <td key={c.header} className={`${c.align ? styles.alignRight : ''} ${c.secondary ? styles.secondary : ''}`}>{c.render(row)}</td>)}
                  {actions && <td className={styles.actions}><div>{actions(row)}</div></td>}
                </tr>
              ))}
            </tbody>
          </table>
          {!list.loading && list.rows.length === 0 && (list.filtered ? <EmptyState title="No matching records" message="Try a different search or clear the filters." /> : <EmptyState {...empty} />)}
        </div>
      )}
      {list.total > 0 && !list.error && (
        <nav className={styles.pager} aria-label={`${label} pages`}>
          <span>{from}–{Math.min(from + list.rows.length - 1, list.total)} of {list.total}</span>
          <div><IconButton icon={ChevronLeft} label="Previous page" disabled={list.page === 1 || list.busy} onClick={list.previous} /><IconButton icon={ChevronRight} label="Next page" disabled={!list.hasNext || list.busy} onClick={list.next} /></div>
        </nav>
      )}
    </div>
  );
}

/** Plain table for small, unpaginated data. */
export function SimpleTable({ head, children, label }: { head: (string | { text: string; right: true })[]; children: ReactNode; label: string }) {
  return (
    <div className={styles.scroll}><table><caption className="sr-only">{label}</caption>
      <thead><tr>{head.map((h) => (typeof h === 'string' ? <th key={h}>{h}</th> : <th key={h.text} className={styles.alignRight}>{h.text}</th>))}</tr></thead>
      <tbody>{children}</tbody>
    </table></div>
  );
}
export const cell = { right: styles.alignRight, strong: styles.strong, sub: styles.sub, link: styles.link, person: styles.person };
