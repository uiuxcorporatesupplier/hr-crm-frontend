'use client';
import { useEffect, useState } from 'react';
import { get } from '@/services/api';
import type { Customer, Lead } from '@/types';
import styles from './RecordPicker.module.css';

interface Item { id: string; title: string; subtitle: string }
interface Props { id: string; className: string; source: 'customers' | 'leads'; value: string; initialLabel: string; onChange: (id: string) => void; required?: boolean; 'aria-invalid'?: boolean; 'aria-describedby'?: string }

const load = async (source: Props['source'], term: string, signal: AbortSignal): Promise<Item[]> => {
  const q = `?limit=8${term ? `&search=${encodeURIComponent(term)}` : ''}`;
  if (source === 'customers') return (await get<Customer[]>(`/crm/customers${q}`, signal)).map((c) => ({ id: c.id, title: c.name, subtitle: c.customerCode }));
  return (await get<Lead[]>(`/crm/leads${q}`, signal)).filter((l) => l.status !== 'converted').map((l) => ({ id: l.id, title: l.fullName, subtitle: l.companyName ?? l.leadCode }));
};

/** Combobox that searches customers or leads on the server. */
export function RecordPicker({ source, value, initialLabel, onChange, ...input }: Props) {
  const [text, setText] = useState(initialLabel);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Item[] | null>(null);
  const [active, setActive] = useState(-1);
  const listId = `${input.id}-list`;

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = setTimeout(() => { load(source, value ? '' : text.trim(), controller.signal).then((r) => { setItems(r); setActive(-1); }, () => { if (!controller.signal.aborted) setItems([]); }); }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [open, text, source, value]);

  const choose = (item: Item) => { setText(item.title); onChange(item.id); setOpen(false); };
  return (
    <div className={styles.wrap} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) { setOpen(false); if (!value) setText(''); } }}>
      <input
        {...input} type="text" role="combobox" autoComplete="off" aria-expanded={open} aria-controls={listId} aria-autocomplete="list" aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        placeholder={source === 'customers' ? 'Search customers…' : 'Search leads…'} value={text}
        onFocus={() => setOpen(true)} onChange={(e) => { setText(e.target.value); if (value) onChange(''); setOpen(true); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setOpen(true); const n = items?.length ?? 0; if (n) setActive((a) => (e.key === 'ArrowDown' ? (a + 1) % n : (a - 1 + n) % n)); }
          else if (e.key === 'Enter' && open && items?.[active]) { e.preventDefault(); choose(items[active]); }
          else if (e.key === 'Escape' && open) { e.preventDefault(); e.stopPropagation(); setOpen(false); }
        }}
      />
      {open && (
        <ul id={listId} role="listbox" className={styles.list}>
          {items === null && <li className={styles.note}>Searching…</li>}
          {items?.length === 0 && <li className={styles.note}>No matches</li>}
          {items?.map((item, i) => (
            <li key={item.id} id={`${listId}-${i}`} role="option" aria-selected={item.id === value} className={i === active ? styles.active : undefined} onMouseDown={(e) => { e.preventDefault(); choose(item); }}>
              <span>{item.title}</span><small>{item.subtitle}</small>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
