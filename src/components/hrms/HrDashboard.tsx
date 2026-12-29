'use client';
import { Banknote, CalendarCheck, CalendarDays, ClipboardList, ListTodo, Plane, UserPlus, Users } from 'lucide-react';
import Link from 'next/link';
import { LinkButton } from '@/components/common/Button';
import { ColumnChart } from '@/components/common/Charts';
import { Avatar, Card, ErrorState, PageHeader, Skeleton, StatCard } from '@/components/common/Display';
import { useSession } from '@/context/SessionContext';
import { useApi } from '@/hooks/useApi';
import { formatDate, formatMonth } from '@/lib/format';
import { leaveLabel } from '@/lib/labels';
import layout from '@/styles/layout.module.css';
import type { Employee, Holiday, Leave } from '@/types';
import { CheckInCard } from './CheckInCard';
import { DecisionButtons, useLeaveActions } from './panels';
import { greeting } from '@/lib/greeting';

interface Data {
  totalEmployees: number; presentToday: number; absentToday: number; onLeaveToday: number; pendingLeaves: number; pendingTasks: number; payrollMonth: string; payrollTotal: number | null;
  weekly: { date: string; onTime: number; late: number }[]; holidays: Holiday[]; leaveRequests: Leave[]; recentEmployees: Employee[]; recentActivity: { id: string; summary: string; actorName: string; createdAt: string }[];
}
export function HrDashboard() {
  const { user, fmt, designations } = useSession();
  const { data: d, error, reload } = useApi<Data>('/hrms/dashboard');
  const { decide } = useLeaveActions(reload);
  return (
    <>
      <PageHeader title={greeting(fmt.hour(), user.displayName)} subtitle={fmt.longToday()}>
        <nav aria-label="Quick actions" className={layout.actions}>
          <LinkButton variant="secondary" icon={CalendarCheck} href="/hrms/attendance">View attendance</LinkButton>
          <LinkButton variant="secondary" icon={Plane} href="/hrms/leaves">Review leave</LinkButton>
          <LinkButton variant="secondary" icon={ClipboardList} href="/hrms/tasks?new=1">Assign task</LinkButton>
          <LinkButton icon={UserPlus} href="/hrms/employees?new=1">Add employee</LinkButton>
        </nav>
      </PageHeader>
      {error ? <ErrorState message={error} onRetry={reload} /> : !d ? <Skeleton rows={10} height={28} /> : (
        <div className={layout.stack}>
          <div className={layout.stats}>
            <StatCard icon={Users} label="Total employees" value={d.totalEmployees} note="Active" href="/hrms/employees" />
            <StatCard icon={CalendarCheck} href="/hrms/attendance" label="Present today" value={d.presentToday} note={`${d.absentToday} not checked in`} />
            <StatCard icon={Plane} href="/hrms/leaves" attention={d.pendingLeaves > 0} label="On leave today" value={d.onLeaveToday} note={`${d.pendingLeaves} request${d.pendingLeaves === 1 ? '' : 's'} pending`} />
            <StatCard icon={ListTodo} href="/hrms/tasks" label="Pending tasks" value={d.pendingTasks} note="Pending or in progress" />
          </div>
          {user.employeeId && <CheckInCard onChange={reload} />}
          <div className={`${layout.two} ${layout.fill}`}>
            <Card title="Weekly attendance" subtitle="Employees who checked in, last 7 days">
              <ColumnChart title="Employees who checked in per day" series={[{ name: 'On time', color: '#0D9488' }, { name: 'Late', color: '#D97706' }]} groups={d.weekly.map((w) => ({ label: formatDate(w.date, { weekday: 'short', day: 'numeric' }), values: [w.onTime, w.late] }))} />
            </Card>
            <div className={layout.stack}>
              <Card title="Pending leave requests" action={<Link className={layout.more} href="/hrms/leaves">View all</Link>}>
                {d.leaveRequests.length ? <ul className={layout.list}>{d.leaveRequests.map((l) => (
                  <li key={l.id}><div className={layout.grow}><strong>{l.employeeName}</strong><small>{leaveLabel(l.type)} · {formatDate(l.startDate, { day: 'numeric', month: 'short' })}–{formatDate(l.endDate, { day: 'numeric', month: 'short' })} · {l.days} day{l.days === 1 ? '' : 's'}</small></div><DecisionButtons name={l.employeeName} onDecide={(x) => decide(l, x)} /></li>
                ))}</ul> : <p className={layout.empty}>No requests are waiting.</p>}
              </Card>
              {d.payrollTotal !== null && <StatCard href="/hrms/payroll" icon={Banknote} label={`Payroll, ${formatMonth(d.payrollMonth)}`} value={fmt.money(d.payrollTotal)} note="Net salary of all records this month" />}
            </div>
          </div>
          <div className={`${layout.three} ${layout.fill}`}>
            <Card title="Recent employees" action={<Link className={layout.more} href="/hrms/employees">View all</Link>}>
              {d.recentEmployees.length ? <ul className={layout.list}>{d.recentEmployees.map((e) => <li key={e.id}><Avatar name={e.fullName} /><div className={layout.grow}><Link href={`/hrms/employees/${e.id}`}>{e.fullName}</Link><small>{designations.find((x) => x.id === e.designationId)?.name ?? e.employeeCode} · Joined {formatDate(e.joiningDate)}</small></div></li>)}</ul> : <p className={layout.empty}>No employees yet.</p>}
            </Card>
            <Card title="Recent activity">
              {d.recentActivity.length ? <ul className={layout.list}>{d.recentActivity.slice(0, 5).map((a) => <li key={a.id}><div className={layout.grow}><span>{a.summary.replace(/\d{4}-\d{2}-\d{2}/g, (x) => formatDate(x))}</span><small>{a.actorName} · {fmt.dateTime(a.createdAt)}</small></div></li>)}</ul> : <p className={layout.empty}>Nothing yet.</p>}
            </Card>
            <Card title="Upcoming holidays" action={<Link className={layout.more} href="/hrms/holidays">Calendar</Link>}><HolidayList holidays={d.holidays} /></Card>
          </div>
        </div>
      )}
    </>
  );
}
export function HolidayList({ holidays }: { holidays: Holiday[] }) {
  if (!holidays.length) return <p className={layout.empty}>No upcoming holidays.</p>;
  return <ul className={layout.list}>{holidays.map((h) => <li key={h.id}><CalendarDays size={18} color="var(--accent-text)" aria-hidden /><div className={layout.grow}><strong>{h.name}</strong><small>{formatDate(h.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</small></div></li>)}</ul>;
}
