'use client';
import { Download } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/common/Button';
import { BarList, ColumnChart } from '@/components/common/Charts';
import { SimpleTable, cell } from '@/components/common/DataTable';
import { Card, ErrorState, PageHeader, Skeleton } from '@/components/common/Display';
import { useSession } from '@/context/SessionContext';
import { useAction } from '@/hooks/useAction';
import { useApi } from '@/hooks/useApi';
import { formatMonth } from '@/lib/format';
import { label } from '@/lib/labels';
import { download } from '@/services/api';
import layout from '@/styles/layout.module.css';

interface Bucket { key: string; count: number; value: number }
interface Month { month: string; conversions: number; won: number; lost: number; wonValue: number; lostValue: number }
interface Person { name: string; leads: number; conversions: number; won: number; lost: number; wonValue: number }
interface Data { leadsBySource: Bucket[]; leadsByStatus: Bucket[]; dealsByStage: Bucket[]; monthly: Month[]; performance: Person[] }

export function CrmReports() {
  const { fmt } = useSession();
  const { run, busy } = useAction();
  const [from, setFrom] = useState(`${fmt.today().slice(0, 4)}-01-01`);
  const [to, setTo] = useState(fmt.today());
  const valid = Boolean(from && to && from <= to);
  const { data: d, error, reload } = useApi<Data>(valid ? `/crm/reports?from=${from}&to=${to}` : null);
  const csv = (report: string, name: string) => <Button size="sm" variant="secondary" icon={Download} busy={busy} aria-label={`Export ${name} as CSV`} onClick={() => run(() => download(`/crm/reports/export?from=${from}&to=${to}&report=${report}`))}>CSV</Button>;
  const bars = (rows: Bucket[], money: boolean): ReactNode => (rows.some((r) => r.count)
    ? <BarList rows={rows.map((r) => ({ label: label(r.key), value: money ? r.value : r.count, display: money ? fmt.money(r.value) : String(r.count), note: money ? `${r.count} deal${r.count === 1 ? '' : 's'}` : undefined }))} />
    : <p className={layout.empty}>No data in this period.</p>);
  const num = (text: string) => ({ text, right: true as const });
  return (
    <>
      <PageHeader title="Sales reports" subtitle="Won deal value is not confirmed payment or accounting revenue." />
      <div className={layout.stack}>
        <div className={layout.row}>
          <label className={layout.row}>From <input className={layout.input} type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className={layout.row}>To <input className={layout.input} type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></label>
        </div>
        {!valid ? <ErrorState message="Choose a start date that is on or before the end date." /> : error ? <ErrorState message={error} onRetry={reload} /> : !d ? <Skeleton rows={10} height={28} /> : (
          <>
            <Card title="Monthly won deal value" action={csv('won-lost', 'won and lost deals')}>
              {d.monthly.some((m) => m.wonValue) ? <ColumnChart title="Won deal value per month" series={[{ name: 'Won value', color: '#2563EB' }]} groups={d.monthly.map((m) => ({ label: formatMonth(m.month, 'short'), values: [m.wonValue] }))} format={fmt.compactMoney} /> : <p className={layout.empty}>No deals won in this period.</p>}
            </Card>
            <div className={layout.three}>
              <Card title="Leads by source" action={csv('leads-by-source', 'leads by source')}>{bars(d.leadsBySource, false)}</Card>
              <Card title="Leads by status" action={csv('leads-by-status', 'leads by status')}>{bars(d.leadsByStatus, false)}</Card>
              <Card title="Deals by stage" action={csv('deals-by-stage', 'deals by stage')}>{bars(d.dealsByStage, true)}</Card>
            </div>
            <Card flush title="Conversions, won and lost deals by month" action={csv('conversions', 'monthly lead conversions')}>
              <SimpleTable label="Conversions, won and lost deals by month" head={['Month', num('Leads converted'), num('Won'), num('Lost'), num('Won value'), num('Lost value')]}>
                {d.monthly.map((m) => <tr key={m.month}><td>{formatMonth(m.month)}</td><td className={cell.right}>{m.conversions}</td><td className={cell.right}>{m.won}</td><td className={cell.right}>{m.lost}</td><td className={cell.right}>{fmt.money(m.wonValue)}</td><td className={cell.right}>{fmt.money(m.lostValue)}</td></tr>)}
              </SimpleTable>
            </Card>
            <Card flush={d.performance.length > 0} title="Salesperson performance" action={csv('performance', 'salesperson performance')}>
              {d.performance.length ? (
                <SimpleTable label="Salesperson performance" head={['Salesperson', num('Leads'), num('Converted'), num('Won'), num('Lost'), num('Won value')]}>
                  {d.performance.map((p, i) => <tr key={i}><td className={cell.strong}>{p.name}</td><td className={cell.right}>{p.leads}</td><td className={cell.right}>{p.conversions}</td><td className={cell.right}>{p.won}</td><td className={cell.right}>{p.lost}</td><td className={cell.right}>{fmt.money(p.wonValue)}</td></tr>)}
                </SimpleTable>
              ) : <p className={layout.empty}>No data in this period.</p>}
            </Card>
          </>
        )}
      </div>
    </>
  );
}
