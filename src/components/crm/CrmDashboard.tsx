'use client';
import { Banknote, BriefcaseBusiness, CalendarPlus, CircleAlert, Handshake, Plus, Target, UserPlus } from 'lucide-react';
import Link from 'next/link';
import { LinkButton } from '@/components/common/Button';
import { BarList, ColumnChart } from '@/components/common/Charts';
import { Badge, Card, ErrorState, PageHeader, Skeleton, StatCard } from '@/components/common/Display';
import { useSession } from '@/context/SessionContext';
import { useApi } from '@/hooks/useApi';
import { formatMonth } from '@/lib/format';
import { greeting } from '@/lib/greeting';
import { label } from '@/lib/labels';
import layout from '@/styles/layout.module.css';

interface FollowUp { id: string; title: string; type: string; relatedName: string; dueAt: string }
interface Data {
  totalLeads: number; newLeads: number; activeCustomers: number; openDeals: number; openValue: number; wonDeals: number; lostDeals: number; wonThisMonth: number;
  overdueCount: number; upcomingCount: number; pipeline: { stage: string; count: number; value: number }[]; monthly: { month: string; count: number; value: number }[];
  upcoming: FollowUp[]; overdue: FollowUp[]; recentDeals: { id: string; title: string; relatedName: string; value: number; stage: string }[];
  recentActivities: { id: string; title: string; type: string; relatedName: string; status: string; assignedToName: string }[];
}
const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

export function CrmDashboard() {
  const { user, fmt } = useSession();
  const { data: d, error, reload } = useApi<Data>('/crm/dashboard');
  // Overdue first: those need attention today.
  const followUps = d ? [...d.overdue.map((x) => ({ ...x, late: true })), ...d.upcoming.map((x) => ({ ...x, late: false }))].slice(0, 6) : [];
  return (
    <>
      <PageHeader title={greeting(fmt.hour(), user.displayName)} subtitle={fmt.longToday()}>
        <nav aria-label="Quick actions" className={layout.actions}>
          <LinkButton variant="secondary" icon={CalendarPlus} href="/crm/activities?new=1">Schedule follow-up</LinkButton>
          <LinkButton variant="secondary" icon={BriefcaseBusiness} href="/crm/customers?new=1">Add customer</LinkButton>
          <LinkButton variant="secondary" icon={Plus} href="/crm/deals?new=1">Create deal</LinkButton>
          <LinkButton icon={UserPlus} href="/crm/leads?new=1">Add lead</LinkButton>
        </nav>
      </PageHeader>
      {error ? <ErrorState message={error} onRetry={reload} /> : !d ? <Skeleton rows={10} height={28} /> : (
        <div className={layout.stack}>
          <div className={layout.stats}>
            <StatCard href="/crm/leads" icon={Target} label="Total leads" value={d.totalLeads} note={`${d.newLeads} new`} />
            <StatCard icon={BriefcaseBusiness} href="/crm/customers" label="Active customers" value={d.activeCustomers} note="Currently served" />
            <StatCard icon={Handshake} href="/crm/deals" label="Open deals" value={d.openDeals} note={`Pipeline value ${fmt.money(d.openValue)}`} />
            <StatCard icon={Banknote} href="/crm/reports" label="Won this month" value={fmt.money(d.wonThisMonth)} note={`All time: ${d.wonDeals} won, ${d.lostDeals} lost`} />
          </div>
          <div className={`${layout.two} ${layout.fill}`}>
            <Card title="Monthly sales" subtitle="Won deal value, not confirmed payments">
              {d.monthly.some((m) => m.value) ? <ColumnChart title="Won deal value per month" series={[{ name: 'Won value', color: '#2563EB' }]} groups={d.monthly.map((m) => ({ label: formatMonth(m.month, 'short'), values: [m.value] }))} format={fmt.compactMoney} /> : <p className={layout.empty}>No deals won in the last {d.monthly.length} months.</p>}
            </Card>
            <Card title="Sales pipeline" subtitle="Open deals by stage" action={<Link className={layout.more} href="/crm/deals">View deals</Link>}>
              <BarList rows={d.pipeline.map((p) => ({ label: label(p.stage), value: p.value, display: fmt.money(p.value), note: count(p.count, 'deal') }))} />
            </Card>
          </div>
          <div className={`${layout.three} ${layout.fill}`}>
            <Card title="Follow-ups" subtitle={`${d.overdueCount} overdue, ${d.upcomingCount} upcoming`} action={<Link className={layout.more} href={`/crm/activities?view=${d.overdueCount ? 'overdue' : 'upcoming'}`}>View all</Link>}>
              {followUps.length ? <ul className={layout.list}>{followUps.map((f) => <li key={f.id}><div className={layout.grow}><strong>{f.title}</strong><small>{f.relatedName} · {fmt.dateTime(f.dueAt)}</small></div>{f.late && <Badge code="overdue" tone="error" />}</li>)}</ul> : <p className={layout.empty}>No follow-ups are scheduled.</p>}
            </Card>
            <Card title="Recent deals" action={<Link className={layout.more} href="/crm/deals">View all</Link>}>
              {d.recentDeals.length ? <ul className={layout.list}>{d.recentDeals.map((x) => <li key={x.id}><div className={layout.grow}><Link href={`/crm/deals?open=${x.id}`}>{x.title}</Link><small>{x.relatedName} · {fmt.money(x.value)}</small></div><Badge code={x.stage} /></li>)}</ul> : <p className={layout.empty}>No deals yet.</p>}
            </Card>
            <Card title="Recent activity" action={<Link className={layout.more} href="/crm/activities">View all</Link>}>
              {d.recentActivities.length ? <ul className={layout.list}>{d.recentActivities.map((a) => <li key={a.id}><div className={layout.grow}><strong>{a.title}</strong><small>{label(a.type)} · {a.relatedName} · {a.assignedToName}</small></div>{a.status === 'completed' ? <Badge code="completed" /> : <CircleAlert size={16} color="var(--muted)" aria-label="Pending" />}</li>)}</ul> : <p className={layout.empty}>No completed activities yet.</p>}
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
