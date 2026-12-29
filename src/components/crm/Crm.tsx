'use client';
import { Archive, ArchiveRestore, ArrowRightLeft, Check, KanbanSquare, Pencil, Plus, Table2 } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button, IconButton } from '@/components/common/Button';
import { DataTable, cell, type Column, type FilterDef } from '@/components/common/DataTable';
import { Badge, EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/common/Display';
import { RecordForm, withoutEmpty, type FormField } from '@/components/common/RecordForm';
import { Operations, type Row } from '@/components/operations/Operations';
import { useFeedback } from '@/context/FeedbackContext';
import { useSession } from '@/context/SessionContext';
import { useAction } from '@/hooks/useAction';
import { useApi } from '@/hooks/useApi';
import { useArchive } from '@/hooks/useArchive';
import { useList } from '@/hooks/useList';
import { formatDate } from '@/lib/format';
import { ACTIVITY_TYPES, CUSTOMER_STATUS, DEAL_STAGES, LEAD_SOURCES, LEAD_STATUS, options } from '@/lib/labels';
import { api, get } from '@/services/api';
import { preferences } from '@/store/preferences';
import { useAppDispatch, useAppSelector } from '@/store/store';
import layout from '@/styles/layout.module.css';
import styles from './Crm.module.css';
import { CrmDashboard } from './CrmDashboard';
import { CrmReports } from './CrmReports';

export type Kind = 'leads' | 'customers' | 'contacts' | 'deals' | 'activities';
const KINDS: Record<Kind, { title: string; one: string; sort: string; empty: string }> = {
  leads: { title: 'Leads', one: 'lead', sort: 'createdAt:desc', empty: 'Add the first person or company interested in your services.' },
  customers: { title: 'Customers', one: 'customer', sort: 'createdAt:desc', empty: 'Add a customer, or convert a qualified lead.' },
  contacts: { title: 'Contacts', one: 'contact', sort: 'fullName:asc', empty: 'Add the people you speak to at each customer.' },
  deals: { title: 'Deals', one: 'deal', sort: 'createdAt:desc', empty: 'Create a deal for a customer or lead.' },
  activities: { title: 'Activities', one: 'activity', sort: 'dueAt:asc', empty: 'Schedule a call, meeting or follow-up.' },
};
interface Person { id: string; name: string }

export function CrmPage({ feature }: { feature: string }) {
  if (feature === 'dashboard') return <CrmDashboard />;
  if (feature === 'reports') return <CrmReports />;
  if (feature in KINDS) return <CrmList key={feature} kind={feature as Kind} />;
  return <Operations feature={feature} />;
}

export function CrmList({ kind, fixed = {}, labels, embedded }: { kind: Kind; fixed?: Record<string, string>; labels?: Record<string, string>; embedded?: boolean }) {
  const { fmt, can } = useSession();
  const { confirm } = useFeedback();
  const { run } = useAction();
  const router = useRouter(), here = usePathname(), params = useSearchParams();
  const { title, one, sort, empty } = KINDS[kind];
  const path = `/crm/${kind}`;
  const view = params.get('view');
  const list = useList<Row>(path, { sort, fixed, filters: kind === 'activities' && !embedded && view ? { view } : undefined });
  const dispatch = useAppDispatch();
  const board = useAppSelector((s) => s.preferences.dealBoard) && kind === 'deals' && !embedded;
  const [edit, setEdit] = useState<Row | null | undefined>();
  const [selected, setSelected] = useState(new Set<string>());
  const [assign, setAssign] = useState(false);
  const archive = useArchive(path, one, list.reload);
  const everyone = can('crm.all');
  const people = useApi<Person[]>(everyone ? '/crm/activities/assignees' : null).data ?? [];
  const salespeople = people.map((p) => ({ value: p.id, label: p.name }));

  const wantsNew = params.get('new') === '1', wanted = params.get('open');
  useEffect(() => {
    if (embedded) return;
    if (wantsNew) setEdit(null);
    if (wanted && (kind === 'leads' || kind === 'deals')) void run(async () => setEdit(await get<Row>(`${path}/${encodeURIComponent(wanted)}`)));
  }, [embedded, wantsNew, wanted, kind, path, run]);
  const close = () => { setEdit(undefined); if (!embedded && (wantsNew || wanted)) router.replace(here); };

  const moveStage = async (d: Row, stage: string) => {
    if (stage === d.stage) return;
    let lostReason: string | undefined;
    if (stage === 'lost') {
      const answer = await confirm({ title: 'Mark deal as lost', message: d.title, confirmLabel: 'Mark as lost', input: { label: 'Reason', required: true } });
      if (!answer) return;
      lostReason = answer.value;
    }
    if (await run(() => api('POST', `/crm/deals/${d.id}/stage`, { stage, lostReason }), 'Deal stage updated.')) list.reload();
  };
  const convert = async (d: Row) => {
    if (await confirm({ title: 'Convert this lead?', message: `${d.companyName || d.fullName} becomes a customer with ${d.fullName} as the contact. Linked deals move to the customer.`, confirmLabel: 'Convert' })
      && await run(() => api('POST', `${path}/${d.id}/convert`), 'Lead converted to a customer.')) list.reload();
  };
  const complete = async (d: Row) => { if (await run(() => api('PATCH', `${path}/${d.id}`, { status: 'completed' }), 'Activity completed.')) list.reload(); };

  const name = (text: string, sub?: string | null) => (d: Row) => <><button type="button" className={cell.link} onClick={() => setEdit(d)} disabled={d.archived}>{d[text]}</button>{sub && <span className={cell.sub}>{d[sub]}</span>}</>;
  const assigned: Column<Row> = { header: 'Salesperson', render: (d) => d.assignedToName ?? '—', secondary: true };
  const status: Column<Row> = { header: 'Status', render: (d) => <Badge code={d.status} /> };
  const columns: Record<Kind, Column<Row>[]> = {
    leads: [{ header: 'Name', render: name('fullName', 'leadCode') }, { header: 'Company', render: (d) => d.companyName ?? '—', secondary: true }, status, { header: 'Estimated value', sort: 'estimatedValue', align: 'right', secondary: true, render: (d) => fmt.money(d.estimatedValue) }, { header: 'Next follow-up', render: (d) => formatDate(d.nextFollowUpDate), secondary: true }, assigned],
    customers: [{ header: 'Customer', sort: 'name', render: (d) => <><Link className={cell.link} href={`/crm/customers/${d.id}`}>{d.name}</Link><span className={cell.sub}>{d.customerCode}</span></> }, { header: 'Email', render: (d) => d.email ?? '—', secondary: true }, { header: 'Phone', render: (d) => d.phone ?? '—', secondary: true }, status, assigned],
    contacts: [{ header: 'Name', sort: 'fullName', render: name('fullName', 'designation') }, { header: 'Customer', render: (d) => <Link className={cell.link} href={`/crm/customers/${d.customerId}?tab=contacts`}>{d.customerName}</Link> }, { header: 'Email', render: (d) => d.email ?? '—', secondary: true }, { header: 'Phone', render: (d) => d.phone ?? '—', secondary: true }],
    deals: [{ header: 'Deal', render: name('title', 'relatedName') }, { header: 'Value', sort: 'value', align: 'right', render: (d) => fmt.money(d.value) }, { header: 'Stage', render: (d) => <StageSelect deal={d} onChange={moveStage} /> }, { header: 'Expected close', render: (d) => formatDate(d.expectedCloseDate), secondary: true }, assigned],
    activities: [{ header: 'Activity', render: name('title', 'relatedName') }, { header: 'Type', render: (d) => <Badge code={d.type} tone="neutral" />, secondary: true }, { header: 'Due', sort: 'dueAt', render: (d) => <>{fmt.dateTime(d.dueAt)}{d.status === 'pending' && d.dueAt && d.dueAt < new Date().toISOString() && <> <Badge code="overdue" tone="error" /></>}</> }, status, { ...assigned, header: 'Assigned to' }],
  };
  const filters: Record<Kind, FilterDef[]> = {
    leads: [{ key: 'status', label: 'Status', options: options(LEAD_STATUS) }, { key: 'source', label: 'Source', options: options(LEAD_SOURCES) }],
    customers: [{ key: 'status', label: 'Status', options: options(CUSTOMER_STATUS) }],
    contacts: [],
    deals: [{ key: 'stage', label: 'Stage', options: options(DEAL_STAGES) }],
    activities: [{ key: 'view', label: 'When', options: options(['today', 'upcoming', 'overdue', 'completed']) }, { key: 'type', label: 'Type', options: options(ACTIVITY_TYPES) }],
  };
  const add = <Button size={embedded ? 'sm' : 'md'} icon={Plus} onClick={() => setEdit(null)}>Add {one}</Button>;
  return (
    <>
      {!embedded && (
        <PageHeader title={title}>
          {kind === 'deals' && <Button variant="secondary" icon={board ? Table2 : KanbanSquare} onClick={() => dispatch(preferences.actions.toggleBoard())}>{board ? 'Table view' : 'Board view'}</Button>}
          {add}
        </PageHeader>
      )}
      {board ? <DealBoard onStage={moveStage} onOpen={setEdit} /> : (
        <DataTable
          list={list} label={title} searchPlaceholder={kind === 'activities' ? undefined : `Search ${kind}`} archivable exportPath={`${path}/export`} toolbar={embedded && add}
          filters={[...filters[kind], ...(everyone && !embedded ? [{ key: 'assignedTo', label: 'Salesperson', options: salespeople }] : [])]}
          columns={columns[kind]} empty={{ title: `No ${kind} yet`, message: empty, action: embedded ? undefined : add }}
          selection={kind === 'leads' && everyone ? { selected, onChange: setSelected, bar: <Button size="sm" onClick={() => setAssign(true)}>Assign selected</Button> } : undefined}
          actions={(d) => (
            <>
              {!d.archived && kind === 'leads' && d.status === 'qualified' && <Button size="sm" variant="ghost" icon={ArrowRightLeft} onClick={() => void convert(d)}>Convert</Button>}
              {!d.archived && kind === 'activities' && d.status === 'pending' && <IconButton icon={Check} label={`Complete ${d.title}`} onClick={() => void complete(d)} />}
              {!d.archived && <IconButton icon={Pencil} label={`Edit ${d.fullName ?? d.name ?? d.title}`} onClick={() => setEdit(d)} />}
              <IconButton icon={d.archived ? ArchiveRestore : Archive} label={`${d.archived ? 'Restore' : 'Archive'} ${d.fullName ?? d.name ?? d.title}`} onClick={() => archive(d, d.fullName ?? d.name ?? d.title)} />
            </>
          )}
        />
      )}
      {edit !== undefined && <CrmForm kind={kind} record={edit ?? undefined} initial={{ ...fixed, ...labels }} fixedRelation={embedded} salespeople={salespeople} onClose={close} onSaved={list.reload} />}
      {assign && <RecordForm title={`Assign ${selected.size} lead${selected.size === 1 ? '' : 's'}`} fields={[{ name: 'assignedTo', label: 'Salesperson', type: 'select', required: true, options: salespeople }]} successMessage="Leads assigned." onClose={() => setAssign(false)} onSaved={() => { setSelected(new Set()); list.reload(); }} onSubmit={async (v) => { for (const id of selected) await api('PATCH', `${path}/${id}`, v); }} />}
    </>
  );
}

function CrmForm({ kind, record, initial, fixedRelation, salespeople, onClose, onSaved }: { kind: Kind; record?: Row; initial: object; fixedRelation?: boolean; salespeople: { value: string; label: string }[]; onClose: () => void; onSaved: () => void }) {
  const { can, user } = useSession();
  const one = KINDS[kind].one;
  const reach: FormField[] = [{ name: 'email', label: 'Email', type: 'email', half: true }, { name: 'phone', label: 'Phone', type: 'tel', half: true, max: 30 }];
  const notes: FormField = { name: 'notes', label: 'Notes', type: 'textarea', max: kind === 'contacts' ? 2000 : 4000 };
  const fields: Record<Kind, FormField[]> = {
    leads: [
      { name: 'fullName', label: 'Full name', required: true, max: 120 }, { name: 'companyName', label: 'Company name', max: 160 }, ...reach,
      { name: 'source', label: 'Lead source', type: 'select', required: true, options: options(LEAD_SOURCES), half: true },
      ...(record?.status === 'converted' ? [] : [{ name: 'status', label: 'Status', type: 'select' as const, required: true, options: options(LEAD_STATUS.filter((s) => s !== 'converted')), half: true }]),
      { name: 'service', label: 'Interested service', max: 160 }, { name: 'estimatedValue', label: 'Estimated value', type: 'money', half: true }, { name: 'nextFollowUpDate', label: 'Next follow-up', type: 'date', half: true },
    ],
    customers: [
      { name: 'name', label: 'Company or customer name', required: true, max: 160 }, ...reach, { name: 'website', label: 'Website' }, { name: 'address', label: 'Address', type: 'textarea', max: 500 },
      { name: 'industry', label: 'Industry', half: true, max: 80 }, { name: 'status', label: 'Status', type: 'select', required: true, options: options(CUSTOMER_STATUS), half: true }, { name: 'services', label: 'Services provided' },
    ],
    contacts: [{ name: 'fullName', label: 'Full name', required: true, max: 120 }, { name: 'customerId', label: 'Customer', type: 'picker', source: 'customers', required: true }, { name: 'designation', label: 'Designation', max: 80 }, ...reach],
    deals: [
      { name: 'title', label: 'Deal title', required: true },
      ...(fixedRelation && !record ? [] : [{ name: 'for', label: 'Deal is for', type: 'select' as const, required: true, options: options(['customer', 'lead']) }]),
      { name: 'customerId', label: 'Customer', type: 'picker', source: 'customers', required: true, visible: (v) => v.for !== 'lead' },
      { name: 'leadId', label: 'Lead', type: 'picker', source: 'leads', required: true, visible: (v) => v.for === 'lead' },
      { name: 'value', label: 'Deal value', type: 'money', required: true, half: true }, { name: 'expectedCloseDate', label: 'Expected closing date', type: 'date', half: true }, { name: 'service', label: 'Service or product', max: 160 },
    ],
    activities: [
      { name: 'title', label: 'Title', required: true }, { name: 'type', label: 'Type', type: 'select', required: true, options: options(ACTIVITY_TYPES), half: true }, { name: 'status', label: 'Status', type: 'select', required: true, options: options(['pending', 'completed']), half: true },
      ...(record || fixedRelation ? [] : [
        { name: 'relatedType', label: 'Related to', type: 'select' as const, required: true, options: options(['customer', 'lead']) },
        { name: 'customer', label: 'Customer', type: 'picker' as const, source: 'customers' as const, required: true, visible: (v: Record<string, string>) => v.relatedType !== 'lead' },
        { name: 'lead', label: 'Lead', type: 'picker' as const, source: 'leads' as const, required: true, visible: (v: Record<string, string>) => v.relatedType === 'lead' },
      ]),
      { name: 'dueAt', label: 'Due date and time', type: 'datetime', required: true },
    ],
  };
  const all = [...fields[kind], ...(can('crm.all') && kind !== 'contacts' ? [{ name: 'assignedTo', label: 'Assigned salesperson', type: 'select' as const, required: true, options: salespeople }] : []), notes];
  const start = record
    ? { ...record, for: record.customerId ? 'customer' : 'lead', customerIdLabel: record.customerName ?? record.relatedName, leadIdLabel: record.relatedName }
    : { source: 'website', status: { leads: 'new', customers: 'active', activities: 'pending', contacts: '', deals: '' }[kind], assignedTo: user.uid, type: 'follow_up', relatedType: 'customer', for: 'customer', ...initial };
  const save = (values: Record<string, string | number | null>) => {
    const { for: target, customer, lead, ...v } = values;
    // The API takes exactly one of customerId and leadId, and one relatedId for either type.
    if (kind === 'deals' && record) Object.assign(v, target === 'lead' ? { customerId: null } : { leadId: null });
    if (kind === 'activities' && !record) Object.assign(v, fixedRelation ? { relatedType: 'customer', relatedId: (initial as { relatedId: string }).relatedId } : { relatedId: customer ?? lead });
    return record ? api('PATCH', `/crm/${kind}/${record.id}`, v) : api('POST', `/crm/${kind}`, withoutEmpty(v));
  };
  return <RecordForm title={`${record ? 'Edit' : 'Add'} ${one}`} fields={all} initial={start} submitLabel={record ? 'Save changes' : `Add ${one}`} successMessage={`${one.charAt(0).toUpperCase()}${one.slice(1)} saved.`} onClose={onClose} onSaved={onSaved} onSubmit={save} />;
}

function StageSelect({ deal, onChange }: { deal: Row; onChange: (d: Row, stage: string) => Promise<void> }) {
  return <select className={styles.stage} aria-label={`Stage of ${deal.title}`} disabled={deal.archived} value={deal.stage} onChange={(e) => void onChange(deal, e.target.value)}>{options(DEAL_STAGES).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>;
}

function DealBoard({ onStage, onOpen }: { onStage: (d: Row, stage: string) => Promise<void>; onOpen: (d: Row) => void }) {
  const { fmt } = useSession();
  const { data, error, reload } = useApi<{ stage: string; total: number; value: number; deals: Row[] }[]>('/crm/deals/board');
  const [over, setOver] = useState<string | null>(null);
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <Skeleton rows={8} height={28} />;
  if (data.every((c) => !c.total)) return <EmptyState title="No deals yet" message={KINDS.deals.empty} />;
  const drop = (id: string, stage: string) => { const deal = data.flatMap((c) => c.deals).find((d) => d.id === id); if (deal) void onStage(deal, stage); };
  return (
    <div className={styles.board} role="group" aria-label="Sales pipeline" tabIndex={0}>
      {options(DEAL_STAGES).map(({ value: stage, label: text }) => {
        const c = data.find((x) => x.stage === stage) ?? { total: 0, value: 0, deals: [] };
        return (
          <section key={stage} className={styles.column} data-over={over === stage || undefined} aria-label={text}
            onDragOver={(e) => { e.preventDefault(); setOver(stage); }} onDragLeave={() => setOver(null)} onDrop={(e) => { e.preventDefault(); setOver(null); drop(e.dataTransfer.getData('text/plain'), stage); }}>
            <header><h2>{text}</h2><span>{c.total}</span><p>{fmt.money(c.value)}</p></header>
            {c.deals.map((d) => (
              <article key={d.id} className={styles.deal} draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', d.id)}>
                <button type="button" className={cell.link} onClick={() => onOpen(d)}>{d.title}</button>
                <p className={layout.muted}>{d.relatedName}</p>
                <strong>{fmt.money(d.value)}</strong>
                <p className={layout.muted}>{d.assignedToName}{d.expectedCloseDate && ` · ${formatDate(d.expectedCloseDate, { day: 'numeric', month: 'short' })}`}</p>
                <StageSelect deal={d} onChange={onStage} />
              </article>
            ))}
            {c.total > c.deals.length && <p className={layout.muted}>Latest {c.deals.length} shown. Use the table for all.</p>}
          </section>
        );
      })}
    </div>
  );
}
