'use client';
import { useRef, type ReactNode } from 'react';
import styles from './Tabs.module.css';

export interface Tab { id: string; label: string }
export function Tabs({ tabs, active, onChange, label, children }: { tabs: Tab[]; active: string; onChange: (id: string) => void; label: string; children: ReactNode }) {
  const list = useRef<HTMLDivElement>(null);
  const move = (by: number) => {
    const i = tabs.findIndex((t) => t.id === active);
    const next = tabs[(i + by + tabs.length) % tabs.length]!;
    onChange(next.id);
    list.current?.querySelector<HTMLElement>(`#tab-${next.id}`)?.focus();
  };
  return (
    <>
      <div ref={list} role="tablist" aria-label={label} className={styles.tabs} onKeyDown={(e) => { if (e.key === 'ArrowRight') move(1); if (e.key === 'ArrowLeft') move(-1); }}>
        {tabs.map((t) => <button key={t.id} id={`tab-${t.id}`} type="button" role="tab" aria-selected={t.id === active} aria-controls="tab-panel" tabIndex={t.id === active ? 0 : -1} onClick={() => onChange(t.id)}>{t.label}</button>)}
      </div>
      <div id="tab-panel" role="tabpanel" aria-labelledby={`tab-${active}`}>{children}</div>
    </>
  );
}
