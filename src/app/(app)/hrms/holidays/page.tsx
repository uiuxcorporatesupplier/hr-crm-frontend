'use client';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button, IconButton } from '@/components/common/Button';
import { Badge, Card, Loaded, PageHeader } from '@/components/common/Display';
import { MonthPicker, MonthView } from '@/components/common/MonthView';
import { HolidayForm } from '@/components/hrms/forms';
import { useFeedback } from '@/context/FeedbackContext';
import { useSession } from '@/context/SessionContext';
import { useAction } from '@/hooks/useAction';
import { useApi } from '@/hooks/useApi';
import { useEditor } from '@/hooks/useEditor';
import { formatDate } from '@/lib/format';
import { api } from '@/services/api';
import layout from '@/styles/layout.module.css';
import type { Holiday } from '@/types';

export default function HolidaysPage() {
  const { can, fmt } = useSession();
  const manage = can('holidays.manage');
  const [month, setMonth] = useState(fmt.today().slice(0, 7));
  const year = month.slice(0, 4);
  const state = useApi<Holiday[]>(`/hrms/holidays?year=${year}`);
  const editor = useEditor<Holiday>();
  const { confirm } = useFeedback();
  const { run } = useAction();
  const remove = async (h: Holiday) => {
    if (await confirm({ title: 'Remove this holiday?', message: `${h.name} on ${formatDate(h.date)} will count as a normal working day in attendance.`, confirmLabel: 'Remove', danger: true }) && await run(() => api('DELETE', `/hrms/holidays/${h.id}`), 'Holiday removed.')) state.reload();
  };
  return (
    <>
      <PageHeader title="Holidays" subtitle="Company holidays are excluded from absences and leave days">{manage && <Button icon={Plus} onClick={editor.create}>Add holiday</Button>}</PageHeader>
      <div className={layout.two}>
        <Card title="Calendar" action={<MonthPicker month={month} onChange={setMonth} />}>
          <MonthView month={month} today={fmt.today()} render={(date) => state.data?.filter((h) => h.date === date).map((h) => <Badge key={h.id} code="holiday" text={h.name} />)} />
        </Card>
        <Card title={`Holidays in ${year}`}><Loaded state={state}>{(rows) => rows.length ? (
          <ul className={layout.list}>{rows.map((h) => (
            <li key={h.id}><div className={layout.grow}><strong>{h.name}</strong><small>{formatDate(h.date, { weekday: 'long', day: 'numeric', month: 'long' })}{h.description && ` · ${h.description}`}</small></div>
              {manage && <><IconButton icon={Pencil} label={`Edit ${h.name}`} onClick={() => editor.edit(h)} /><IconButton icon={Trash2} label={`Remove ${h.name}`} onClick={() => remove(h)} /></>}</li>
          ))}</ul>
        ) : <p className={layout.empty}>No holidays in {year}.</p>}</Loaded></Card>
      </div>
      {editor.open && <HolidayForm record={editor.record} onClose={editor.close} onSaved={state.reload} />}
    </>
  );
}
