'use client';
import { Archive, ArchiveRestore, Pencil, Plus } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Button, IconButton } from '@/components/common/Button';
import { DataTable, cell } from '@/components/common/DataTable';
import { Badge, EmptyState, PageHeader } from '@/components/common/Display';
import { Tabs } from '@/components/common/Tabs';
import { TaskForm, useEmployeeOptions } from '@/components/hrms/forms';
import { useSession } from '@/context/SessionContext';
import { useArchive } from '@/hooks/useArchive';
import { useEditor } from '@/hooks/useEditor';
import { useList } from '@/hooks/useList';
import { formatDate } from '@/lib/format';
import { PRIORITIES, TASK_STATUS, options } from '@/lib/labels';
import type { Task } from '@/types';

function TaskTable({ view, search }: { view: 'mine' | 'all'; search: string }) {
  const { can, fmt } = useSession();
  const manage = can('tasks.manage');
  const list = useList<Task>('/hrms/tasks', { sort: 'dueDate:asc', fixed: view === 'mine' ? { view } : {}, search });
  const editor = useEditor<Task>();
  const archive = useArchive('/hrms/tasks', 'task', list.reload);
  const employees = useEmployeeOptions(manage && view === 'all');
  const add = manage && <Button icon={Plus} onClick={editor.create}>Assign task</Button>;
  return (
    <>
      <DataTable
        list={list} label="Tasks" searchPlaceholder="Search task title" archivable={manage} exportPath={manage && view === 'all' ? '/hrms/tasks/export' : undefined} toolbar={add}
        filters={[{ key: 'status', label: 'Status', options: options(TASK_STATUS) }, { key: 'priority', label: 'Priority', options: options(PRIORITIES) }, ...(manage && view === 'all' ? [{ key: 'assigneeId', label: 'Employee', options: employees }] : [])]}
        empty={{ title: view === 'mine' ? 'You have no tasks' : 'No tasks yet', message: view === 'mine' ? 'Tasks assigned to you will appear here.' : 'Assign the first task to an employee.' }}
        columns={[
          { header: 'Task', render: (t) => <><button type="button" className={cell.link} onClick={() => editor.edit(t)}>{t.title}</button>{t.description && <span className={cell.sub}>{t.description.length > 90 ? `${t.description.slice(0, 90)}…` : t.description}</span>}</> },
          ...(view === 'all' ? [{ header: 'Assigned to', secondary: true, render: (t: Task) => t.assigneeName }] : []),
          { header: 'Priority', secondary: true, render: (t) => <Badge code={t.priority} /> },
          { header: 'Due', sort: 'dueDate', render: (t) => <>{formatDate(t.dueDate)}{t.status !== 'completed' && t.dueDate < fmt.today() && <span className={cell.sub}><Badge code="overdue" tone="error" /></span>}</> },
          { header: 'Status', render: (t) => <><Badge code={t.status} />{t.completedAt && <span className={cell.sub}>{fmt.dateTime(t.completedAt)}</span>}</> },
        ]}
        actions={(t) => <>{!t.archived && <IconButton icon={Pencil} label={`Update ${t.title}`} onClick={() => editor.edit(t)} />}{manage && <IconButton icon={t.archived ? ArchiveRestore : Archive} label={`${t.archived ? 'Restore' : 'Archive'} ${t.title}`} onClick={() => archive(t, t.title)} />}</>}
      />
      {editor.open && (editor.record || manage) && <TaskForm record={editor.record} onClose={editor.close} onSaved={list.reload} />}
    </>
  );
}

export default function TasksPage() {
  const { can, user } = useSession();
  const search = useSearchParams().get('search') ?? '';
  const tabs = [...(can('tasks.manage') ? [{ id: 'all', label: 'All tasks' }] : []), ...(user.employeeId ? [{ id: 'mine', label: 'My tasks' }] : [])];
  const [tab, setTab] = useState(tabs[0]?.id ?? '');
  if (!tabs.length) return <EmptyState title="Your account is not linked to an employee profile" message="Ask the company owner to link it in Settings." />;
  return (
    <>
      <PageHeader title="Tasks" subtitle="Work assigned to employees" />
      <Tabs label="Task views" tabs={tabs} active={tab} onChange={setTab}><TaskTable key={`${tab}${search}`} view={tab as 'mine' | 'all'} search={search} /></Tabs>
    </>
  );
}
