'use client';
import { Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { get, messageOf } from '@/services/api';
import type { ModuleName } from '@/types';
import styles from './SearchBox.module.css';
import { useDismiss } from './useDismiss';

interface Result { type: string; id: string; title: string; subtitle: string; link: string }

/** Header search across the active module. Ctrl+K focuses it. */
export function SearchBox({ module }: { module: ModuleName }) {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<Result[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  useDismiss(box, open, () => setOpen(false));

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen(true); input.current?.focus(); } };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, []);
  useEffect(() => {
    const q = text.trim();
    if (q.length < 2) { setResults(null); setError(null); return; }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      get<Result[]>(`/search?module=${module}&q=${encodeURIComponent(q)}`, controller.signal).then((r) => { setResults(r); setError(null); setActive(0); }, (e: unknown) => { if (!controller.signal.aborted) setError(messageOf(e)); });
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [text, module]);

  const go = (r: Result) => { setOpen(false); setText(''); input.current?.blur(); router.push(r.link); };
  const name = module === 'hrms' ? 'employees and tasks' : 'leads, customers and deals';
  return (
    <div ref={box} className={styles.box} data-open={open || undefined}>
      <button type="button" className={styles.trigger} aria-label="Search" onClick={() => { setOpen(true); requestAnimationFrame(() => input.current?.focus()); }}><Search size={18} aria-hidden /></button>
      <div className={styles.input}>
        <Search size={16} aria-hidden />
        <input
          ref={input} type="text" role="combobox" aria-expanded={open && text.trim().length > 1} aria-controls="global-results" aria-label={`Search ${name}`} placeholder="Search… (Ctrl+K)" value={text} maxLength={60}
          onFocus={() => setOpen(true)} onChange={(e) => { setText(e.target.value); setOpen(true); }}
          onKeyDown={(e) => {
            const n = results?.length ?? 0;
            if (e.key === 'ArrowDown' && n) { e.preventDefault(); setActive((a) => (a + 1) % n); }
            if (e.key === 'ArrowUp' && n) { e.preventDefault(); setActive((a) => (a - 1 + n) % n); }
            if (e.key === 'Enter' && results?.[active]) go(results[active]);
          }}
        />
      </div>
      {open && text.trim().length > 1 && (
        <ul id="global-results" role="listbox" className={styles.results}>
          {error ? <li className={styles.note}>{error}</li> : results === null ? <li className={styles.note}>Searching…</li> : results.length === 0 ? <li className={styles.note}>Nothing found for “{text.trim()}”</li> : results.map((r, i) => (
            <li key={`${r.type}${r.id}`} role="option" aria-selected={i === active} onMouseEnter={() => setActive(i)} onMouseDown={(e) => { e.preventDefault(); go(r); }}><span>{r.title}<small>{r.subtitle}</small></span><em>{r.type}</em></li>
          ))}
        </ul>
      )}
    </div>
  );
}
