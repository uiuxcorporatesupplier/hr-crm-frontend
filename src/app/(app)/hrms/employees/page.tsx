'use client';
import { Archive, ArchiveRestore, Banknote, Eye, Pencil, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button, IconButton } from '@/components/common/Button';
import { DataTable, cell } from '@/components/common/DataTable';
import { Avatar, Badge, PageHeader } from '@/components/common/Display';
import { EmployeeEditor } from '@/components/hrms/forms';
import { useSession } from '@/context/SessionContext';
import { useAction } from '@/hooks/useAction';
import { useArchive } from '@/hooks/useArchive';
import { useEditor } from '@/hooks/useEditor';
import { useList } from '@/hooks/useList';
import { formatDate } from '@/lib/format';
import { EMPLOYEE_STATUS, EMPLOYMENT_TYPES, label, options } from '@/lib/labels';
import { download } from '@/services/api';
import type { Employee } from '@/types';

export default function EmployeesPage() {
  const { departments, designations } = useSession();
  const router = useRouter();
  const list = useList<Employee>('/hrms/employees', { sort: 'fullName:asc' });
  const editor = useEditor<Employee>();
  const archive = useArchive('/hrms/employees', 'employee', list.reload);
  const { busy, run } = useAction();
  const add = <Button icon={Plus} onClick={editor.create}>Add employee</Button>;
  return (
    <>
      <PageHeader title="Employees" subtitle="Everyone who works at the company"><Button variant="secondary" icon={Banknote} busy={busy} onClick={() => run(() => download('/hrms/employees/export/salaries'))}>Export salaries</Button>{add}</PageHeader>
      <DataTable
        list={list} label="Employees" searchPlaceholder="Search name, ID, email or phone" archivable exportPath="/hrms/employees/export"
        filters={[{ key: 'status', label: 'Status', options: options(EMPLOYEE_STATUS) }, { key: 'departmentId', label: 'Department', options: departments.filter((d) => !d.archived).map((d) => ({ value: d.id, label: d.name })) }, { key: 'employmentType', label: 'Type', options: options(EMPLOYMENT_TYPES) }]}
        empty={{ title: 'No employees yet', message: 'Add your first employee to start tracking attendance, leave and payroll.', action: add }}
        columns={[
          { header: 'Employee', sort: 'fullName', render: (e) => <div className={cell.person}><Avatar name={e.fullName} /><div><Link className={cell.link} href={`/hrms/employees/${e.id}`}>{e.fullName}</Link><span className={cell.sub}>{e.employeeCode}</span></div></div> },
          { header: 'Department', secondary: true, render: (e) => <>{departments.find((d) => d.id === e.departmentId)?.name ?? '—'}<span className={cell.sub}>{designations.find((d) => d.id === e.designationId)?.name}</span></> },
          { header: 'Contact', secondary: true, render: (e) => <>{e.email ?? '—'}<span className={cell.sub}>{e.phone}</span></> },
          { header: 'Type', secondary: true, render: (e) => label(e.employmentType) },
          { header: 'Joined', sort: 'joiningDate', secondary: true, render: (e) => formatDate(e.joiningDate) },
          { header: 'Status', render: (e) => <Badge code={e.status} /> },
        ]}
        actions={(e) => <>
          <IconButton icon={Eye} label={`View ${e.fullName}`} onClick={() => router.push(`/hrms/employees/${e.id}`)} />
          {!e.archived && <IconButton icon={Pencil} label={`Edit ${e.fullName}`} onClick={() => editor.edit(e)} />}
          <IconButton icon={e.archived ? ArchiveRestore : Archive} label={`${e.archived ? 'Restore' : 'Archive'} ${e.fullName}`} onClick={() => archive(e, e.fullName)} />
        </>}
      />
      {editor.open && <EmployeeEditor record={editor.record} onClose={editor.close} onSaved={list.reload} />}
    </>
  );
}
