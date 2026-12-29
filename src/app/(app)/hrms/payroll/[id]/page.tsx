'use client';
import { ArrowLeft, Printer } from 'lucide-react';
import { useParams } from 'next/navigation';
import { Button, LinkButton } from '@/components/common/Button';
import { Badge, ErrorState, Skeleton } from '@/components/common/Display';
import { DEFAULT_LOGO } from '@/lib/brand';
import { useSession } from '@/context/SessionContext';
import { useApi } from '@/hooks/useApi';
import { formatDate, formatMonth } from '@/lib/format';
import type { Payroll } from '@/types';
import styles from './statement.module.css';

export default function StatementPage() {
  const { id } = useParams<{ id: string }>();
  const { settings, logo, fmt, departments, designations } = useSession();
  const { data: p, error, reload } = useApi<Payroll>(`/hrms/payroll/${id}`);
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!p) return <Skeleton rows={8} />;
  const earnings = [['Basic salary', p.basicSalary], ['Allowances', p.allowances], ['Bonus', p.bonus]] as const;
  return (
    <>
      <div className={`${styles.actions} no-print`}><LinkButton href="/hrms/payroll" variant="secondary" icon={ArrowLeft}>Back</LinkButton><Button icon={Printer} onClick={() => window.print()}>Print</Button></div>
      <article className={styles.sheet}>
        <header>
          <div className={styles.company}>
            {/* eslint-disable-next-line @next/next/no-img-element -- stored as a small data URL */}
            <img src={logo ?? DEFAULT_LOGO} alt="" />
            <div><strong>{settings.companyName}</strong><p>{[settings.address, settings.phone, settings.email].filter(Boolean).join('\n')}</p></div>
          </div>
          <div className={styles.title}><h1>Salary statement</h1><p>{formatMonth(p.month)}</p><Badge code={p.status} /></div>
        </header>
        <dl>
          {([['Employee', p.employeeName], ['Employee ID', p.employeeCode], ['Department', departments.find((d) => d.id === p.departmentId)?.name], ['Designation', designations.find((d) => d.id === p.designationId)?.name], ['Payment date', formatDate(p.paymentDate)], ['Payment reference', p.paymentReference]] as const).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v ?? '—'}</dd></div>)}
        </dl>
        <table>
          <thead><tr><th>Description</th><th>Amount ({settings.currency})</th></tr></thead>
          <tbody>{earnings.map(([k, v]) => <tr key={k}><td>{k}</td><td>{fmt.money(v)}</td></tr>)}<tr><td>Deductions</td><td>− {fmt.money(p.deductions)}</td></tr></tbody>
          <tfoot><tr><th>Net salary</th><td>{fmt.money(p.netSalary)}</td></tr></tfoot>
        </table>
        {p.remarks && <p className={styles.remarks}><strong>Remarks:</strong> {p.remarks}</p>}
        <footer>Generated from {settings.companyName} records. This is an internal salary record, not a statutory payslip or tax document.</footer>
      </article>
    </>
  );
}
