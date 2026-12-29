'use client';
import { CircleAlert, ListTodo } from 'lucide-react';
import Link from 'next/link';
import { Badge, Card, EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/common/Display';
import { useSession } from '@/context/SessionContext';
import { useApi } from '@/hooks/useApi';
import { formatDate } from '@/lib/format';
import { greeting } from '@/lib/greeting';
import layout from '@/styles/layout.module.css';
import type { Holiday, Task } from '@/types';
import { CheckInCard } from './CheckInCard';
import { HolidayList } from './HrDashboard';
import { LeaveBalances } from './panels';

interface Data { linked: boolean; openTasks: number; overdueTasks: number; holidays: Holiday[]; tasks: Task[] }
export function EmployeeDashboard() {
  const { user, fmt } = useSession();
  const { data: d, error, reload } = useApi<Data>('/hrms/dashboard/me');
  return (
    <>
      <PageHeader title={greeting(fmt.hour(), user.displayName)} subtitle={fmt.longToday()} />
      {error ? <ErrorState message={error} onRetry={reload} /> : !d ? <Skeleton rows={8} height={28} /> : !d.linked || !user.employeeId ? <EmptyState title="Your account is not linked to an employee profile" message="Ask the company owner to link it in Settings, then you can check in, apply for leave and see your tasks." /> : (
        <div className={layout.stack}>
          <CheckInCard />
          <LeaveBalances employeeId={user.employeeId} />
          <div className={layout.two}>
            <Card title="My open tasks" subtitle={d.overdueTasks ? `${d.overdueTasks} overdue` : undefined} action={<Link className={layout.more} href="/hrms/tasks">View all {d.openTasks}</Link>}>
              {d.tasks.length ? <ul className={layout.list}>{d.tasks.map((t) => <li key={t.id}>{t.dueDate < fmt.today() ? <CircleAlert size={18} color="var(--error)" aria-label="Overdue" /> : <ListTodo size={18} color="var(--muted)" aria-hidden />}<div className={layout.grow}><strong>{t.title}</strong><small>Due {formatDate(t.dueDate)}</small></div><Badge code={t.status} /></li>)}</ul> : <p className={layout.empty}>You have no open tasks.</p>}
            </Card>
            <Card title="Upcoming holidays"><HolidayList holidays={d.holidays} /></Card>
          </div>
        </div>
      )}
    </>
  );
}
