'use client';
import { Ban, Plus } from 'lucide-react';
import { useState } from 'react';
import { Button, IconButton } from '@/components/common/Button';
import { DataTable, cell } from '@/components/common/DataTable';
import { Badge, Card, EmptyState, Loaded, PageHeader } from '@/components/common/Display';
import { MonthPicker, MonthView } from '@/components/common/MonthView';
import { Tabs } from '@/components/common/Tabs';
import { LeaveForm, useEmployeeOptions } from '@/components/hrms/forms';
import { DecisionButtons, LeaveBalances, useLeaveActions } from '@/components/hrms/panels';
import { useSession } from '@/context/SessionContext';
import { useApi } from '@/hooks/useApi';
import { useEditor } from '@/hooks/useEditor';
import { useList } from '@/hooks/useList';
import { formatDate } from '@/lib/format';
import { LEAVE_STATUS, LEAVE_TYPES, leaveLabel, options } from '@/lib/labels';
import layout from '@/styles/layout.module.css';
import type { Holiday, Leave } from '@/types';

function Requests({ version, onChange }: { version: number; onChange: () => void }) {
  const { can, user } = useSession();
  const manage = can('leaves.manage');
  const list = useList<Leave>('/hrms/leaves', { sort: 'startDate:desc' });
  const { decide, cancel } = useLeaveActions(() => { list.reload(); onChange(); });
  const employees = useEmployeeOptions(manage);
  return (
    <div className={layout.stack}>
      {user.employeeId && <LeaveBalances employeeId={user.employeeId} version={version} />}
      <DataTable
        list={list} label="Leave requests"
        filters={[{ key: 'status', label: 'Status', options: options(LEAVE_STATUS) }, { key: 'type', label: 'Type', options: options(LEAVE_TYPES, leaveLabel) }, ...(manage ? [{ key: 'employeeId', label: 'Employee', options: employees }] : [])]}
        empty={{ title: 'No leave requests', message: manage ? 'Requests from employees will appear here.' : 'Apply for leave and track its approval here.' }}
        columns={[
          ...(manage ? [{ header: 'Employee', render: (l: Leave) => <span className={cell.strong}>{l.employeeName}</span> }] : []),
          { header: 'Type', render: (l) => <>{leaveLabel(l.type)}<span className={cell.sub}>{l.reason}</span></> },
          { header: 'Dates', sort: 'startDate', render: (l) => <>{formatDate(l.startDate, { day: 'numeric', month: 'short' })} – {formatDate(l.endDate)}</> },
          { header: 'Days', align: 'right', render: (l) => l.days },
          { header: 'Status', render: (l) => <Badge code={l.status} /> },
          { header: 'Remarks', secondary: true, render: (l) => (l.decidedByName ? <>{l.remarks ?? '—'}<span className={cell.sub}>{l.decidedByName}</span></> : '—') },
        ]}
        actions={(l) => <>
          {manage && l.status === 'pending' && (l.employeeId !== user.employeeId || user.roles.includes('ADMIN')) && <DecisionButtons name={l.employeeName} onDecide={(d) => decide(l, d)} />}
          {(l.status === 'pending' || (manage && l.status === 'approved')) && <IconButton icon={Ban} label={`Cancel leave of ${l.employeeName}`} onClick={() => cancel(l)} />}
        </>}
      />
    </div>
  );
}

function LeaveCalendar() {
  const { fmt } = useSession();
  const [month, setMonth] = useState(fmt.today().slice(0, 7));
  const leaves = useApi<Leave[]>(`/hrms/leaves/calendar?month=${month}`);
  const holidays = useApi<Holiday[]>(`/hrms/holidays?year=${month.slice(0, 4)}`);
  return (
    <Card title="Approved leave" action={<MonthPicker month={month} onChange={setMonth} />}>
      <Loaded state={leaves} rows={6}>{(rows) => <MonthView month={month} today={fmt.today()} render={(date) => <>
        {holidays.data?.filter((h) => h.date === date).map((h) => <Badge key={h.id} code="holiday" tone="neutral" text={h.name} />)}
        {rows.filter((l) => l.startDate <= date && l.endDate >= date).map((l) => <Badge key={l.id} code="leave" text={l.employeeName} />)}
      </>} />}</Loaded>
    </Card>
  );
}

export default function LeavesPage() {
  const { can, user } = useSession();
  const [tab, setTab] = useState('requests');
  const [version, setVersion] = useState(0);
  const editor = useEditor<never>();
  if (!can('leaves.manage') && !user.employeeId) return <EmptyState title="Your account is not linked to an employee profile" message="Ask the company owner to link it in Settings." />;
  return (
    <>
      <PageHeader title="Leave" subtitle="Requests, balances and the leave calendar"><Button icon={Plus} onClick={editor.create}>Apply for leave</Button></PageHeader>
      <Tabs label="Leave views" active={tab} onChange={setTab} tabs={[{ id: 'requests', label: 'Requests' }, { id: 'calendar', label: 'Calendar' }]}>
        {tab === 'requests' ? <Requests key={version} version={version} onChange={() => setVersion((v) => v + 1)} /> : <LeaveCalendar />}
      </Tabs>
      {editor.open && <LeaveForm onClose={editor.close} onSaved={() => setVersion((v) => v + 1)} />}
    </>
  );
}
