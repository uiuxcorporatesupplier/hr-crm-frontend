'use client';
import { Pencil } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/common/Button';
import { Avatar, Badge, Card, DetailList, ErrorState, Skeleton } from '@/components/common/Display';
import { Tabs } from '@/components/common/Tabs';
import { useSession } from '@/context/SessionContext';
import { useApi } from '@/hooks/useApi';
import { formatDate } from '@/lib/format';
import { label } from '@/lib/labels';
import layout from '@/styles/layout.module.css';
import type { Employee } from '@/types';
import styles from './EmployeeProfile.module.css';
import { EmployeeForm } from './forms';
import { LeaveHistory, MonthAttendance, SalaryPanel } from './panels';

export function EmployeeProfile({ employeeId }: { employeeId: string }) {
  const { can, departments, designations } = useSession();
  const { data: e, error, reload } = useApi<Employee>(`/hrms/employees/${employeeId}`);
  const [tab, setTab] = useState('personal');
  const [editing, setEditing] = useState(false);
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!e) return <Skeleton rows={8} />;
  const manage = can('employees.manage');
  const name = (list: typeof departments, id?: string | null) => list.find((x) => x.id === id)?.name;
  return (
    <>
      <div className={styles.head}>
        <Avatar name={e.fullName} size={56} />
        <div><h1>{e.fullName}</h1><p>{[e.employeeCode, name(designations, e.designationId), name(departments, e.departmentId)].filter(Boolean).join(' · ')}</p></div>
        <Badge code={e.archived ? 'archived' : e.status} />
        {manage && !e.archived && <Button variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>Edit</Button>}
      </div>
      <Tabs label="Employee information" active={tab} onChange={setTab} tabs={[{ id: 'personal', label: 'Personal' }, { id: 'employment', label: 'Employment' }, { id: 'attendance', label: 'Attendance' }, { id: 'leave', label: 'Leave' }, { id: 'salary', label: 'Salary' }]}>
        {tab === 'personal' && (
          <div className={layout.stack}>
            <Card title="Contact"><DetailList items={[['Email', e.email], ['Phone number', e.phone], ['Emergency contact', e.emergencyContactName], ['Emergency phone', e.emergencyContactPhone]]} /></Card>
            {manage && <Card title="Internal notes" subtitle="Only visible to HR and the owner"><p className={layout.notes}>{e.internalNotes || 'No notes.'}</p></Card>}
          </div>
        )}
        {tab === 'employment' && <Card title="Employment"><DetailList items={[['Employee ID', e.employeeCode], ['Department', name(departments, e.departmentId)], ['Designation', name(designations, e.designationId)], ['Joining date', formatDate(e.joiningDate)], ['Employment type', label(e.employmentType)], ['Reporting manager', e.reportingManagerName], ['Work location', e.workLocation], ['Employment status', label(e.status)]]} /></Card>}
        {tab === 'attendance' && <MonthAttendance employeeId={e.id} />}
        {tab === 'leave' && <LeaveHistory employeeId={e.id} />}
        {tab === 'salary' && <SalaryPanel employeeId={e.id} />}
      </Tabs>
      {editing && <EmployeeForm record={e} onClose={() => setEditing(false)} onSaved={reload} />}
    </>
  );
}
