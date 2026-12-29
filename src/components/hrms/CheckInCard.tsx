'use client';
import { Clock, LogIn, LogOut } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Badge, Loaded } from '@/components/common/Display';
import { useSession } from '@/context/SessionContext';
import { useAction } from '@/hooks/useAction';
import { useApi } from '@/hooks/useApi';
import { formatDate, formatHours } from '@/lib/format';
import { api } from '@/services/api';
import type { AttendanceDay } from '@/types';
import layout from '@/styles/layout.module.css';

interface Today { date: string; day: AttendanceDay; canCheckIn: boolean; canCheckOut: boolean; officeStart: string; officeEnd: string }

export function CheckInCard({ onChange }: { onChange?: () => void }) {
  const { fmt } = useSession();
  const state = useApi<Today>('/hrms/attendance/today');
  const { busy, run } = useAction();
  const act = async (action: 'check-in' | 'check-out') => {
    if (await run(async () => state.setData((await api<Today>('POST', `/hrms/attendance/${action}`)).data), action === 'check-in' ? 'Checked in.' : 'Checked out.')) onChange?.(); else state.reload();
  };
  return (
    <section className={layout.strip} aria-label="My attendance today">
      <span className={layout.stripIcon}><Clock size={20} aria-hidden /></span>
      <div className={layout.grow}><h2>My attendance today</h2>{state.data && <p>{formatDate(state.data.date, { weekday: 'long', day: 'numeric', month: 'long' })} · Office hours {state.data.officeStart}–{state.data.officeEnd}</p>}</div>
      <Loaded state={state} rows={1}>{(t) => (
        <>
          <div className={layout.row}>
            {t.day.checkInAt || !t.canCheckIn ? <Badge code={t.day.status} /> : <Badge code="pending" text="Not checked in" />}
            {t.day.late && <Badge code="late" tone="warning" text={`Late by ${t.day.lateMinutes} min`} />}
            {t.day.checkInAt && <span>In {fmt.time(t.day.checkInAt)}{t.day.checkOutAt && ` · Out ${fmt.time(t.day.checkOutAt)} · ${formatHours(t.day.workedMinutes)}`}</span>}
          </div>
          {t.canCheckIn && <Button icon={LogIn} busy={busy} onClick={() => act('check-in')}>Check in</Button>}
          {t.canCheckOut && <Button icon={LogOut} busy={busy} onClick={() => act('check-out')}>Check out</Button>}
        </>
      )}</Loaded>
    </section>
  );
}
