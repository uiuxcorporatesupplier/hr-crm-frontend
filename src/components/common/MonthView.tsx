'use client';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { formatMonth, shiftDay, shiftMonth } from '@/lib/format';
import { IconButton } from './Button';
import styles from './MonthView.module.css';

export function MonthPicker({ month, onChange }: { month: string; onChange: (month: string) => void }) {
  return <div className={styles.picker}><IconButton icon={ChevronLeft} label="Previous month" onClick={() => onChange(shiftMonth(month, -1))} /><strong aria-live="polite">{formatMonth(month)}</strong><IconButton icon={ChevronRight} label="Next month" onClick={() => onChange(shiftMonth(month, 1))} /></div>;
}

export function MonthView({ month, today, render }: { month: string; today: string; render: (date: string) => ReactNode }) {
  const first = `${month}-01`;
  const lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const count = Number(shiftDay(`${shiftMonth(month, 1)}-01`, -1).slice(8));
  return (
    <div className={styles.calendar}>
      {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className={styles.weekday}>{d}</div>)}
      {Array.from({ length: lead }, (_, i) => <div key={`b${i}`} className={styles.blank} />)}
      {Array.from({ length: count }, (_, i) => { const date = shiftDay(first, i); return <div key={date} className={`${styles.day} ${date === today ? styles.today : ''}`}><time dateTime={date}>{i + 1}</time>{render(date)}</div>; })}
    </div>
  );
}
