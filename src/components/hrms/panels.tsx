'use client';
import { Check, Pencil, Printer, X } from 'lucide-react';
import { useState } from 'react';
import { Button, IconButton, LinkButton } from '@/components/common/Button';
import { SimpleTable, cell } from '@/components/common/DataTable';
import { Badge, Card, Loaded, StatCard } from '@/components/common/Display';
import { MonthPicker } from '@/components/common/MonthView';
import { useFeedback } from '@/context/FeedbackContext';
import { useSession } from '@/context/SessionContext';
import { useAction } from '@/hooks/useAction';
import { useApi } from '@/hooks/useApi';
import { formatDate, formatHours, formatMonth } from '@/lib/format';
import { leaveLabel } from '@/lib/labels';
import { api } from '@/services/api';
import layout from '@/styles/layout.module.css';
import type { AttendanceDay, AttendanceSummary, Leave, LeaveBalance, Payroll } from '@/types';
import { CalendarCheck, CalendarX, Clock, Hourglass } from 'lucide-react';
import { SalaryForm } from './forms';

/** One employee's month, used on the profile and the attendance page. */
export function MonthAttendance({ employeeId }: { employeeId: string }) {
  const { fmt } = useSession();
  const [month, setMonth] = useState(fmt.today().slice(0, 7));
  const state = useApi<{ summary: AttendanceSummary; days: AttendanceDay[] }>(`/hrms/attendance/monthly?month=${month}&employeeId=${employeeId}`);
  return (
    <div className={layout.stack}>
      <div className={`${layout.row} ${layout.between}`}><MonthPicker month={month} onChange={setMonth} /></div>
      <Loaded state={state} rows={8}>{({ summary: s, days }) => (
        <>
          <div className={layout.stats}>
            <StatCard icon={CalendarCheck} tone="success" label="Present" value={s.present} note={s.halfDay ? `${s.halfDay} half day${s.halfDay > 1 ? 's' : ''}` : 'Full days'} />
            <StatCard icon={CalendarX} tone="error" label="Absent" value={s.absent} note={`${s.leave} on leave`} />
            <StatCard icon={Clock} tone="warning" label="Late arrivals" value={s.late} />
            <StatCard icon={Hourglass} label="Total hours" value={formatHours(s.workedMinutes)} />
          </div>
          <Card flush>
            <SimpleTable label="Daily attendance" head={['Date', 'Status', 'Check in', 'Check out', { text: 'Hours', right: true }]}>
              {days.filter((d) => d.status !== 'upcoming' && d.status !== 'not_joined').reverse().map((d) => (
                <tr key={d.date}><td className={cell.strong}>{formatDate(d.date, { weekday: 'short', day: 'numeric', month: 'short' })}</td>
                  <td><Badge code={d.status} /> {d.late && <Badge code="late" tone="warning" />}{d.note && <span className={cell.sub}>{d.status === 'leave' ? leaveLabel(d.note) : d.note}</span>}</td>
                  <td>{fmt.time(d.checkInAt)}</td><td>{fmt.time(d.checkOutAt)}</td><td className={cell.right}>{formatHours(d.workedMinutes)}</td></tr>
              ))}
            </SimpleTable>
            {!days.some((d) => d.status !== 'upcoming' && d.status !== 'not_joined') && <p className={layout.empty}>No attendance for this month.</p>}
          </Card>
        </>
      )}</Loaded>
    </div>
  );
}

export function LeaveBalances({ employeeId, version = 0 }: { employeeId: string; version?: number }) {
  return <BalanceCards key={version} employeeId={employeeId} />;
}
function BalanceCards({ employeeId }: { employeeId: string }) {
  const state = useApi<{ year: string; balances: LeaveBalance[] }>(`/hrms/leaves/balance?employeeId=${employeeId}`);
  return <Loaded state={state} rows={2}>{(d) => <div className={layout.stats}>{d.balances.map((b) => <StatCard key={b.type} icon={CalendarCheck} label={leaveLabel(b.type)} value={b.available === null ? `${b.used} used` : `${b.available} left`} note={b.allowance === null ? 'No yearly limit' : `${b.used} used${b.pending ? `, ${b.pending} pending` : ''} of ${b.allowance} in ${d.year}`} />)}</div>}</Loaded>;
}

export function useLeaveActions(after: () => void) {
  const { confirm } = useFeedback();
  const { run } = useAction();
  const decide = async (l: Pick<Leave, 'id' | 'employeeName' | 'startDate' | 'endDate' | 'days'>, decision: 'approved' | 'rejected') => {
    const answer = await confirm({ title: decision === 'approved' ? 'Approve leave?' : 'Reject leave?', message: `${l.employeeName}: ${formatDate(l.startDate)} to ${formatDate(l.endDate)} (${l.days} working day${l.days === 1 ? '' : 's'}).`, confirmLabel: decision === 'approved' ? 'Approve' : 'Reject', danger: decision === 'rejected', input: { label: 'Remarks', required: decision === 'rejected' } });
    if (answer && await run(() => api('POST', `/hrms/leaves/${l.id}/decision`, { decision, remarks: answer.value || null }), `Leave ${decision}.`)) after();
  };
  const cancel = async (l: Leave) => {
    if (await confirm({ title: 'Cancel this leave?', message: 'The days will be returned to the leave balance.', confirmLabel: 'Cancel leave', danger: true }) && await run(() => api('POST', `/hrms/leaves/${l.id}/cancel`), 'Leave cancelled.')) after();
  };
  return { decide, cancel };
}
export function DecisionButtons({ name, onDecide }: { name: string; onDecide: (d: 'approved' | 'rejected') => void }) {
  return <><IconButton tone="approve" icon={Check} label={`Approve leave of ${name}`} onClick={() => onDecide('approved')} /><IconButton tone="reject" icon={X} label={`Reject leave of ${name}`} onClick={() => onDecide('rejected')} /></>;
}

export function LeaveHistory({ employeeId }: { employeeId: string }) {
  const state = useApi<Leave[]>(`/hrms/leaves?employeeId=${employeeId}&limit=50`);
  return (
    <div className={layout.stack}>
      <LeaveBalances employeeId={employeeId} />
      <Card title="Leave history" flush><Loaded state={state}>{(rows) => rows.length ? (
        <SimpleTable label="Leave history" head={['Type', 'Dates', { text: 'Days', right: true }, 'Status', 'Remarks']}>
          {rows.map((l) => <tr key={l.id}><td className={cell.strong}>{leaveLabel(l.type)}</td><td>{formatDate(l.startDate)} – {formatDate(l.endDate)}</td><td className={cell.right}>{l.days}</td><td><Badge code={l.status} /></td><td>{l.remarks ?? '—'}</td></tr>)}
        </SimpleTable>
      ) : <p className={layout.empty}>No leave requests yet.</p>}</Loaded></Card>
    </div>
  );
}

export function SalaryPanel({ employeeId }: { employeeId: string }) {
  const { fmt, can } = useSession();
  const manage = can('salary.manage');
  const salary = useApi<{ basicSalary: number | null; updatedAt: string | null }>(`/hrms/employees/${employeeId}/salary`);
  const history = useApi<Payroll[]>(`/hrms/payroll?limit=50${manage ? `&employeeId=${employeeId}` : ''}`);
  const [editing, setEditing] = useState(false);
  return (
    <div className={layout.stack}>
      <Card title="Basic salary" subtitle="Restricted to HR, the owner and the employee" action={manage && salary.data && <Button variant="secondary" size="sm" icon={Pencil} onClick={() => setEditing(true)}>Change</Button>}>
        <Loaded state={salary} rows={1}>{(s) => <p><strong>{s.basicSalary === null ? 'Not set' : `${fmt.money(s.basicSalary)} per month`}</strong> {s.updatedAt && <span className={layout.muted}>Updated {fmt.dateTime(s.updatedAt)}</span>}</p>}</Loaded>
      </Card>
      <Card title="Salary statements" flush><Loaded state={history}>{(rows) => rows.length ? (
        <SimpleTable label="Salary statements" head={['Month', { text: 'Net salary', right: true }, 'Status', 'Paid on', '']}>
          {rows.map((p) => <tr key={p.id}><td className={cell.strong}>{formatMonth(p.month)}</td><td className={cell.right}>{fmt.money(p.netSalary)}</td><td><Badge code={p.status} /></td><td>{formatDate(p.paymentDate)}</td><td className={cell.right}><LinkButton variant="ghost" size="sm" icon={Printer} href={`/hrms/payroll/${p.id}`}>View</LinkButton></td></tr>)}
        </SimpleTable>
      ) : <p className={layout.empty}>No salary statements yet.</p>}</Loaded></Card>
      {editing && <SalaryForm employeeId={employeeId} current={salary.data?.basicSalary ?? null} onClose={() => setEditing(false)} onSaved={salary.reload} />}
    </div>
  );
}
