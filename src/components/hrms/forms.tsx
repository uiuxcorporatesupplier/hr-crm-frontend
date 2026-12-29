'use client';
import { useRef } from 'react';
import { Dialog } from '@/components/common/Dialog';
import { ErrorState } from '@/components/common/Display';
import { NEW_VALUE, RecordForm, withoutEmpty, type FormField, type FormValues } from '@/components/common/RecordForm';
import { useSession } from '@/context/SessionContext';
import { useApi } from '@/hooks/useApi';
import { ATTENDANCE_STATUS, EMPLOYEE_STATUS, EMPLOYMENT_TYPES, LEAVE_TYPES, PRIORITIES, TASK_STATUS, leaveLabel, options } from '@/lib/labels';
import { api } from '@/services/api';
import type { Employee, Holiday, Payroll, Task } from '@/types';

interface FormProps<T> { record?: T; onClose: () => void; onSaved: () => void }

export function useEmployeeOptions(enabled = true) {
  const { data } = useApi<{ id: string; name: string; code: string }[]>(enabled ? '/hrms/employees/options' : null);
  return (data ?? []).map((e) => ({ value: e.id, label: `${e.name} (${e.code})` }));
}
const save = (path: string, id: string | undefined, values: FormValues) => (id ? api('PATCH', `${path}/${id}`, values) : api('POST', path, withoutEmpty(values)));

/** Saves names typed into the department and designation boxes, and swaps them for their IDs. */
function useTypedNames() {
  const { departments, designations, refresh } = useSession();
  // Kept so that saving again after an error does not add the same name twice.
  const added = useRef(new Map<string, string>());
  const resolve = async (values: FormValues) => {
    const output = { ...values };
    for (const [field, collection, list] of [['departmentId', 'departments', departments], ['designationId', 'designations', designations]] as const) {
      const value = output[field];
      if (typeof value !== 'string' || !value.startsWith(NEW_VALUE)) continue;
      const name = value.slice(NEW_VALUE.length).trim();
      const key = `${collection}:${name.toLowerCase()}`;
      let id = added.current.get(key) ?? list.find((d) => !d.archived && d.name.toLowerCase() === name.toLowerCase())?.id;
      if (!id) {
        id = (await api<{ id: string }>('POST', `/settings/${collection}`, { name })).data.id;
        added.current.set(key, id);
      }
      output[field] = id;
    }
    return output;
  };
  return { resolve, finish: () => { if (added.current.size) void refresh(); } };
}

export function EmployeeForm({ record, defaults, onClose, onSaved }: FormProps<Employee> & { defaults?: Partial<Employee> }) {
  const { departments, designations } = useSession();
  const names = useTypedNames();
  const employees = useEmployeeOptions();
  const pick = (list: typeof departments, current?: string | null) => list.filter((d) => !d.archived || d.id === current).map((d) => ({ value: d.id, label: d.name }));
  const fields: FormField[] = [
    { name: 'fullName', label: 'Full name', required: true, max: 120 },
    { name: 'employeeCode', label: 'Employee ID', half: true, max: 30, required: Boolean(record), help: record ? undefined : 'Leave blank to number automatically.' },
    { name: 'joiningDate', label: 'Joining date', type: 'date', required: true, half: true },
    { name: 'email', label: 'Email', type: 'email', half: true },
    { name: 'phone', label: 'Phone number', type: 'tel', half: true, max: 30 },
    { name: 'departmentId', label: 'Department', type: 'select', options: pick(departments, record?.departmentId), custom: '+ Add new department', half: true },
    { name: 'designationId', label: 'Designation', type: 'select', options: pick(designations, record?.designationId), custom: '+ Add new designation', half: true },
    { name: 'employmentType', label: 'Employment type', type: 'select', options: options(EMPLOYMENT_TYPES), required: true, half: true },
    { name: 'status', label: 'Employment status', type: 'select', options: options(EMPLOYEE_STATUS), required: true, half: true },
    { name: 'reportingManagerId', label: 'Reporting manager', type: 'select', options: employees.filter((e) => e.value !== record?.id), half: true },
    { name: 'workLocation', label: 'Work location', half: true, max: 120 },
    ...(record ? [] : [{ name: 'basicSalary', label: 'Basic monthly salary', type: 'money', help: 'Stored separately with restricted access.' } as FormField]),
    { name: 'emergencyContactName', label: 'Emergency contact name', half: true, max: 120 },
    { name: 'emergencyContactPhone', label: 'Emergency contact phone', type: 'tel', half: true, max: 30 },
    { name: 'internalNotes', label: 'Internal notes', type: 'textarea', help: 'Only visible to HR and the owner.' },
  ];
  return <RecordForm title={record ? 'Edit employee' : 'Add employee'} fields={fields} initial={record ?? { status: 'active', employmentType: 'full_time', ...defaults }} submitLabel={record ? 'Save changes' : 'Add employee'} successMessage={record ? 'Employee updated.' : 'Employee added.'} onClose={() => { names.finish(); onClose(); }} onSaved={onSaved} onSubmit={async (v) => save('/hrms/employees', record?.id, await names.resolve(v))} />;
}

export function SalaryForm({ employeeId, current, onClose, onSaved }: { employeeId: string; current: number | null; onClose: () => void; onSaved: () => void }) {
  return <RecordForm title="Change basic salary" fields={[{ name: 'basicSalary', label: 'Basic monthly salary', type: 'money', required: true, help: 'Applies to payroll created from now on. Existing records do not change.' }]} initial={{ basicSalary: current }} submitLabel="Save salary" successMessage="Salary updated." onClose={onClose} onSaved={onSaved} onSubmit={(v) => api('PUT', `/hrms/employees/${employeeId}/salary`, v)} />;
}

export function TaskForm({ record, onClose, onSaved }: FormProps<Task>) {
  const { can, fmt } = useSession();
  const manage = can('tasks.manage');
  const employees = useEmployeeOptions(manage);
  const known = employees.some((e) => e.value === record?.assigneeId) || !record ? employees : [{ value: record.assigneeId, label: record.assigneeName }, ...employees];
  const fields: FormField[] = manage ? [
    { name: 'title', label: 'Task title', required: true },
    { name: 'description', label: 'Description', type: 'textarea', max: 4000 },
    { name: 'assigneeId', label: 'Assigned employee', type: 'select', options: known, required: true },
    { name: 'priority', label: 'Priority', type: 'select', options: options(PRIORITIES), required: true, half: true },
    { name: 'status', label: 'Status', type: 'select', options: options(TASK_STATUS), required: true, half: true },
    { name: 'startDate', label: 'Start date', type: 'date', half: true },
    { name: 'dueDate', label: 'Due date', type: 'date', required: true, half: true },
    { name: 'remarks', label: 'Remarks', type: 'textarea' },
  ] : [
    { name: 'status', label: 'Status', type: 'select', options: options(TASK_STATUS), required: true },
    { name: 'remarks', label: 'Remarks', type: 'textarea' },
  ];
  return <RecordForm title={!record ? 'Assign task' : manage ? 'Edit task' : record.title} fields={fields} initial={record ?? { priority: 'medium', status: 'pending', startDate: fmt.today() }} submitLabel={record ? 'Save changes' : 'Assign task'} successMessage={record ? 'Task updated.' : 'Task assigned.'} onClose={onClose} onSaved={onSaved} onSubmit={(v) => save('/hrms/tasks', record?.id, v)} />;
}

export function LeaveForm({ onClose, onSaved }: Omit<FormProps<never>, 'record'>) {
  const { can, user } = useSession();
  const manage = can('leaves.manage');
  const employees = useEmployeeOptions(manage);
  const fields: FormField[] = [
    ...(manage ? [{ name: 'employeeId', label: 'Employee', type: 'select', options: employees, required: true } as FormField] : []),
    { name: 'type', label: 'Leave type', type: 'select', options: options(LEAVE_TYPES, leaveLabel), required: true },
    { name: 'startDate', label: 'Start date', type: 'date', required: true, half: true },
    { name: 'endDate', label: 'End date', type: 'date', required: true, half: true, help: 'Weekly offs and holidays are not counted.' },
    { name: 'reason', label: 'Reason', type: 'textarea', required: true, max: 1000 },
  ];
  return <RecordForm title="Apply for leave" fields={fields} initial={{ employeeId: user.employeeId, type: 'casual' }} submitLabel="Submit request" successMessage="Leave request submitted." onClose={onClose} onSaved={onSaved} onSubmit={(v) => api('POST', '/hrms/leaves', v)} />;
}

export function PayrollForm({ record, month, onClose, onSaved }: FormProps<Payroll> & { month: string }) {
  const employees = useEmployeeOptions(!record);
  const fields: FormField[] = [
    ...(record ? [] : [{ name: 'employeeId', label: 'Employee', type: 'select', options: employees, required: true } as FormField, { name: 'month', label: 'Salary month', type: 'month', required: true } as FormField]),
    { name: 'basicSalary', label: 'Basic salary', type: 'money', required: true, half: true },
    { name: 'allowances', label: 'Allowances', type: 'money', required: true, half: true },
    { name: 'bonus', label: 'Bonus', type: 'money', required: true, half: true },
    { name: 'deductions', label: 'Deductions', type: 'money', required: true, half: true },
    { name: 'remarks', label: 'Remarks', type: 'textarea', max: 500, help: 'Net salary = basic + allowances + bonus − deductions.' },
  ];
  return <RecordForm title={record ? `Edit payroll: ${record.employeeName}` : 'Add payroll record'} fields={fields} initial={record ?? { month, allowances: 0, bonus: 0, deductions: 0 }} submitLabel={record ? 'Save changes' : 'Create draft'} successMessage={record ? 'Payroll updated.' : 'Payroll draft created.'} onClose={onClose} onSaved={onSaved} onSubmit={(v) => save('/hrms/payroll', record?.id, v)} />;
}

export function PaymentForm({ record, onClose, onSaved }: { record: Payroll; onClose: () => void; onSaved: () => void }) {
  const { fmt } = useSession();
  return <RecordForm title={`Record payment: ${record.employeeName}`} fields={[{ name: 'paymentDate', label: 'Payment date', type: 'date', required: true }, { name: 'paymentReference', label: 'Payment reference', max: 120, help: 'This only records the payment. No money is transferred.' }]} initial={{ paymentDate: fmt.today() }} submitLabel="Mark as paid" successMessage="Payroll marked as paid." onClose={onClose} onSaved={onSaved} onSubmit={(v) => api('POST', `/hrms/payroll/${record.id}/status`, { status: 'paid', ...v })} />;
}

export function CorrectionForm({ initial, onClose, onSaved }: { initial: { employeeId?: string; date: string; status?: string; checkIn?: string; checkOut?: string }; onClose: () => void; onSaved: () => void }) {
  const employees = useEmployeeOptions();
  const worked = (v: Record<string, string>) => v.status === 'present' || v.status === 'half_day';
  const adding = !initial.employeeId;
  return <RecordForm title={adding ? 'Add attendance' : 'Correct attendance'} fields={[
    { name: 'employeeId', label: 'Employee', type: 'select', options: employees, required: true },
    { name: 'date', label: 'Date', type: 'date', required: true, half: true },
    { name: 'status', label: 'Status', type: 'select', options: options(ATTENDANCE_STATUS), required: true, half: true },
    { name: 'checkIn', label: 'Check-in time', type: 'time', half: true, visible: worked },
    { name: 'checkOut', label: 'Check-out time', type: 'time', half: true, visible: worked },
    { name: 'reason', label: 'Reason for correction', type: 'textarea', required: true, max: 500, help: 'Kept in the audit history.' },
  ]} initial={initial} submitLabel={adding ? 'Save attendance' : 'Save correction'} successMessage={adding ? 'Attendance added.' : 'Attendance corrected.'} onClose={onClose} onSaved={onSaved} onSubmit={(v) => api('PUT', '/hrms/attendance/correction', v)} />;
}

export function HolidayForm({ record, onClose, onSaved }: FormProps<Holiday>) {
  return <RecordForm title={record ? 'Edit holiday' : 'Add holiday'} fields={[{ name: 'name', label: 'Holiday name', required: true, max: 120 }, { name: 'date', label: 'Date', type: 'date', required: true }, { name: 'description', label: 'Description', type: 'textarea', max: 500 }]} initial={record} submitLabel={record ? 'Save changes' : 'Add holiday'} successMessage={record ? 'Holiday updated.' : 'Holiday added.'} onClose={onClose} onSaved={onSaved} onSubmit={(v) => save('/hrms/holidays', record?.id, v)} />;
}

/** List rows leave out internal notes, so the full record is loaded before editing. */
export function EmployeeEditor({ record, defaults, onClose, onSaved }: FormProps<Employee> & { defaults?: Partial<Employee> }) {
  const { data, error } = useApi<Employee>(record ? `/hrms/employees/${record.id}` : null);
  if (record && error) return <Dialog open title="Edit employee" onClose={onClose}><ErrorState message={error} /></Dialog>;
  if (record && !data) return null;
  return <EmployeeForm record={data} defaults={defaults} onClose={onClose} onSaved={onSaved} />;
}
