'use client';
import { BadgeCheck, Banknote, FilePlus2, Pencil, Plus, Printer, Trash2, Undo2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button, IconButton } from '@/components/common/Button';
import { DataTable, cell } from '@/components/common/DataTable';
import { Badge, EmptyState, PageHeader } from '@/components/common/Display';
import { MonthPicker } from '@/components/common/MonthView';
import { PaymentForm, PayrollForm } from '@/components/hrms/forms';
import { useFeedback } from '@/context/FeedbackContext';
import { useSession } from '@/context/SessionContext';
import { useAction } from '@/hooks/useAction';
import { useEditor } from '@/hooks/useEditor';
import { useList } from '@/hooks/useList';
import { formatDate, formatMonth } from '@/lib/format';
import { PAYROLL_STATUS, options } from '@/lib/labels';
import { api } from '@/services/api';
import type { Payroll } from '@/types';

function ManagePayroll() {
  const { fmt } = useSession();
  const { confirm, toast } = useFeedback();
  const router = useRouter();
  const [month, setMonth] = useState(fmt.today().slice(0, 7));
  const list = useList<Payroll>('/hrms/payroll', { sort: 'employeeName:asc', fixed: { month } });
  const editor = useEditor<Payroll>();
  const [paying, setPaying] = useState<Payroll | null>(null);
  const { busy, run } = useAction();

  const generate = () => run(async () => {
    const r = (await api<{ created: number; existing: number; withoutSalary: string[] }>('POST', '/hrms/payroll/generate', { month })).data;
    toast(r.created ? `${r.created} draft${r.created === 1 ? '' : 's'} created.` : 'Every employee with a salary already has a record.');
    if (r.withoutSalary.length) toast(`No basic salary set for: ${r.withoutSalary.slice(0, 5).join(', ')}${r.withoutSalary.length > 5 ? ` and ${r.withoutSalary.length - 5} more` : ''}.`, 'error');
    list.reload();
  });
  const setStatus = async (p: Payroll, status: 'approved' | 'draft') => {
    const ok = await confirm(status === 'approved' ? { title: 'Approve this record?', message: `${p.employeeName}: ${fmt.money(p.netSalary)} for ${formatMonth(p.month)}. The employee will be able to see it.`, confirmLabel: 'Approve' } : { title: 'Move back to draft?', message: 'The employee will no longer see it until it is approved again.', confirmLabel: 'Move to draft' });
    if (ok && await run(() => api('POST', `/hrms/payroll/${p.id}/status`, { status }), status === 'approved' ? 'Payroll approved.' : 'Moved back to draft.')) list.reload();
  };
  const remove = async (p: Payroll) => {
    if (await confirm({ title: 'Delete this draft?', message: `The ${formatMonth(p.month)} draft for ${p.employeeName} will be deleted.`, confirmLabel: 'Delete draft', danger: true }) && await run(() => api('DELETE', `/hrms/payroll/${p.id}`), 'Draft deleted.')) list.reload();
  };
  return (
    <>
      <PageHeader title="Payroll" subtitle="Monthly salary records"><Button variant="secondary" icon={FilePlus2} busy={busy} onClick={generate}>Generate drafts</Button><Button icon={Plus} onClick={editor.create}>Add record</Button></PageHeader>
      <DataTable
        list={list} label="Payroll records" exportPath="/hrms/payroll/export" toolbar={<MonthPicker month={month} onChange={(m) => { setMonth(m); list.setFilter('status', list.filters.status ?? ''); }} />}
        filters={[{ key: 'status', label: 'Status', options: options(PAYROLL_STATUS) }]}
        empty={{ title: `No payroll for ${formatMonth(month)}`, message: 'Generate drafts from the stored basic salaries, then review and approve them.' }}
        columns={[
          { header: 'Employee', render: (p) => <span className={cell.strong}>{p.employeeName}<span className={cell.sub}>{p.employeeCode}</span></span> },
          { header: 'Basic', align: 'right', secondary: true, render: (p) => fmt.money(p.basicSalary) },
          { header: 'Allowances + bonus', align: 'right', secondary: true, render: (p) => fmt.money(p.allowances + p.bonus) },
          { header: 'Deductions', align: 'right', secondary: true, render: (p) => fmt.money(p.deductions) },
          { header: 'Net salary', align: 'right', render: (p) => <span className={cell.strong}>{fmt.money(p.netSalary)}</span> },
          { header: 'Status', render: (p) => <><Badge code={p.status} />{p.paymentDate && <span className={cell.sub}>{formatDate(p.paymentDate)}</span>}</> },
        ]}
        actions={(p) => <>
          {p.status === 'draft' && <><IconButton icon={BadgeCheck} label={`Approve payroll of ${p.employeeName}`} onClick={() => setStatus(p, 'approved')} /><IconButton icon={Pencil} label={`Edit payroll of ${p.employeeName}`} onClick={() => editor.edit(p)} /><IconButton icon={Trash2} label={`Delete draft of ${p.employeeName}`} onClick={() => remove(p)} /></>}
          {p.status === 'approved' && <><IconButton icon={Banknote} label={`Record payment for ${p.employeeName}`} onClick={() => setPaying(p)} /><IconButton icon={Undo2} label={`Move payroll of ${p.employeeName} back to draft`} onClick={() => setStatus(p, 'draft')} /></>}
          <IconButton icon={Printer} label={`Salary statement of ${p.employeeName}`} onClick={() => router.push(`/hrms/payroll/${p.id}`)} />
        </>}
      />
      {editor.open && <PayrollForm record={editor.record} month={month} onClose={editor.close} onSaved={list.reload} />}
      {paying && <PaymentForm record={paying} onClose={() => setPaying(null)} onSaved={list.reload} />}
    </>
  );
}

function MyPayroll() {
  const { fmt } = useSession();
  const router = useRouter();
  const list = useList<Payroll>('/hrms/payroll', { sort: 'month:desc' });
  return (
    <>
      <PageHeader title="My salary" subtitle="Approved and paid salary statements" />
      <DataTable
        list={list} label="Salary statements" empty={{ title: 'No salary statements yet', message: 'They appear here once HR approves them.' }}
        columns={[
          { header: 'Month', render: (p) => <span className={cell.strong}>{formatMonth(p.month)}</span> }, { header: 'Net salary', align: 'right', render: (p) => fmt.money(p.netSalary) },
          { header: 'Status', render: (p) => <Badge code={p.status} /> }, { header: 'Paid on', render: (p) => formatDate(p.paymentDate) },
        ]}
        actions={(p) => <IconButton icon={Printer} label={`View statement for ${formatMonth(p.month)}`} onClick={() => router.push(`/hrms/payroll/${p.id}`)} />}
      />
    </>
  );
}

export default function PayrollPage() {
  const { can, user } = useSession();
  if (can('payroll.manage')) return <ManagePayroll />;
  return user.employeeId ? <MyPayroll /> : <EmptyState title="Your account is not linked to an employee profile" message="Ask the company owner to link it in Settings." />;
}
