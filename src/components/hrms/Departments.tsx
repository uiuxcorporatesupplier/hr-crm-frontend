'use client';
import { ArrowLeft, Building2, Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button, IconButton } from '@/components/common/Button';
import { DataTable, cell } from '@/components/common/DataTable';
import { Avatar, Badge, Card, EmptyState, PageHeader } from '@/components/common/Display';
import { RecordForm } from '@/components/common/RecordForm';
import { useFeedback } from '@/context/FeedbackContext';
import { useSession } from '@/context/SessionContext';
import { useAction } from '@/hooks/useAction';
import { useApi } from '@/hooks/useApi';
import { useEditor } from '@/hooks/useEditor';
import { useList } from '@/hooks/useList';
import { formatDate } from '@/lib/format';
import { EMPLOYEE_STATUS, EMPLOYMENT_TYPES, label, options } from '@/lib/labels';
import { api } from '@/services/api';
import type { Employee } from '@/types';
import { EmployeeEditor } from './forms';
import styles from './Departments.module.css';

type Department = { id: string; name: string };

function EmployeeCount({ id }: { id: string }) {
  // One row is enough: the total comes with every list response.
  const { meta, error } = useApi<Employee[]>(`/hrms/employees?departmentId=${id}&sort=fullName:asc&limit=1`);
  return <small>{error ? 'Count not available' : meta ? `${meta.total} ${meta.total === 1 ? 'employee' : 'employees'}` : 'Counting…'}</small>;
}

export function DepartmentList() {
  const { departments, can, refresh } = useSession();
  const { confirm } = useFeedback();
  const { run } = useAction();
  const [editing, setEditing] = useState<Partial<Department> | null>(null);
  const rows = departments.filter((d) => !d.archived);
  const owner = can('company.manage');
  const add = <Button icon={Plus} onClick={() => setEditing({})}>Add department</Button>;
  const remove = async (d: Department) => {
    if (await confirm({ title: `Remove ${d.name}?`, message: 'It can no longer be chosen for employees. A department that still has employees cannot be removed.', confirmLabel: 'Remove', danger: true }))
      await run(async () => { await api('DELETE', `/settings/departments/${d.id}`); await refresh(); }, 'Department removed.');
  };
  return (
    <>
      <PageHeader title="Departments" subtitle="Open a department to see its employees">{add}</PageHeader>
      {rows.length ? (
        <ul className={styles.grid}>
          {rows.map((d) => (
            <li key={d.id} className={styles.card}>
              <Link href={`/hrms/departments?id=${d.id}`} className={styles.open}>
                <span className={styles.icon}><Building2 size={20} aria-hidden /></span>
                <span className={styles.text}><strong>{d.name}</strong><EmployeeCount id={d.id} /></span>
              </Link>
              {owner && <span className={styles.actions}><IconButton icon={Pencil} label={`Rename ${d.name}`} onClick={() => setEditing(d)} /><IconButton icon={Trash2} label={`Remove ${d.name}`} onClick={() => void remove(d)} /></span>}
            </li>
          ))}
        </ul>
      ) : <Card><EmptyState icon={Building2} title="No departments yet" message="Add a department, then choose it for your employees." action={add} /></Card>}
      {editing && <RecordForm title={editing.id ? 'Rename department' : 'Add department'} fields={[{ name: 'name', label: 'Department name', required: true, max: 80 }]} initial={editing} submitLabel={editing.id ? 'Save changes' : 'Add department'} successMessage={editing.id ? 'Department renamed.' : 'Department added.'} onClose={() => setEditing(null)} onSaved={() => void refresh()} onSubmit={(v) => api(editing.id ? 'PATCH' : 'POST', `/settings/departments${editing.id ? `/${editing.id}` : ''}`, v)} />}
    </>
  );
}

export function DepartmentEmployees({ department }: { department: Department }) {
  const { designations } = useSession();
  const router = useRouter();
  const list = useList<Employee>('/hrms/employees', { sort: 'fullName:asc', fixed: { departmentId: department.id } });
  const editor = useEditor<Employee>();
  const add = <Button icon={Plus} onClick={editor.create}>Add employee</Button>;
  return (
    <>
      <Link href="/hrms/departments" className={styles.back}><ArrowLeft size={16} aria-hidden />All departments</Link>
      <PageHeader title={department.name} subtitle="Employees in this department">{add}</PageHeader>
      <DataTable
        list={list} label={`${department.name} employees`} searchPlaceholder="Search name, ID, email or phone" archivable exportPath="/hrms/employees/export"
        filters={[{ key: 'status', label: 'Status', options: options(EMPLOYEE_STATUS) }, { key: 'employmentType', label: 'Type', options: options(EMPLOYMENT_TYPES) }]}
        empty={{ title: 'No employees in this department', message: 'Add an employee here, or choose this department when you edit an employee.', action: add }}
        columns={[
          { header: 'Employee', sort: 'fullName', render: (e) => <div className={cell.person}><Avatar name={e.fullName} /><div><Link className={cell.link} href={`/hrms/employees/${e.id}`}>{e.fullName}</Link><span className={cell.sub}>{e.employeeCode}</span></div></div> },
          { header: 'Designation', secondary: true, render: (e) => designations.find((d) => d.id === e.designationId)?.name ?? '—' },
          { header: 'Contact', secondary: true, render: (e) => <>{e.email ?? '—'}<span className={cell.sub}>{e.phone}</span></> },
          { header: 'Joined', sort: 'joiningDate', secondary: true, render: (e) => formatDate(e.joiningDate) },
          { header: 'Type', secondary: true, render: (e) => label(e.employmentType) },
          { header: 'Status', render: (e) => <Badge code={e.status} /> },
        ]}
        actions={(e) => <>
          <IconButton icon={Eye} label={`View ${e.fullName}`} onClick={() => router.push(`/hrms/employees/${e.id}`)} />
          {!e.archived && <IconButton icon={Pencil} label={`Edit ${e.fullName}`} onClick={() => editor.edit(e)} />}
        </>}
      />
      {editor.open && <EmployeeEditor record={editor.record} defaults={{ departmentId: department.id }} onClose={editor.close} onSaved={list.reload} />}
    </>
  );
}
