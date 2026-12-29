'use client';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Badge, Card, DetailList, ErrorState, PageHeader, Skeleton } from '@/components/common/Display';
import { Tabs } from '@/components/common/Tabs';
import type { Row } from '@/components/operations/Operations';
import { useSession } from '@/context/SessionContext';
import { useAction } from '@/hooks/useAction';
import { useApi } from '@/hooks/useApi';
import { api } from '@/services/api';
import layout from '@/styles/layout.module.css';
import { CrmList } from './Crm';

const TABS = [{ id: 'overview', label: 'Overview' }, { id: 'contacts', label: 'Contacts' }, { id: 'deals', label: 'Deals' }, { id: 'activities', label: 'Activity' }, { id: 'notes', label: 'Notes' }];

export function CustomerDetail({ id }: { id: string }) {
  const { fmt } = useSession();
  const { data: d, error, reload } = useApi<Row>(`/crm/customers/${id}`);
  const contacts = useApi<Row[]>(`/crm/contacts?customerId=${id}&limit=100`);
  const { run, busy } = useAction();
  const wanted = useSearchParams().get('tab');
  const [tab, setTab] = useState(TABS.some((t) => t.id === wanted) ? wanted! : 'overview');
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!d) return <Skeleton rows={8} height={26} />;
  const setPrimary = async (primaryContactId: string | null) => { if (await run(() => api('PATCH', `/crm/customers/${id}`, { primaryContactId }), 'Primary contact updated.')) reload(); };
  return (
    <>
      <PageHeader title={d.name} subtitle={<span className={layout.row}>{d.customerCode}<Badge code={d.archived ? 'archived' : d.status} /></span>} />
      <Tabs label="Customer information" tabs={TABS} active={tab} onChange={setTab}>
        {tab === 'overview' ? (
          <div className={layout.stack}>
            <Card title="Contact information"><DetailList items={[['Email', d.email], ['Phone', d.phone], ['Website', d.website], ['Address', d.address]]} /></Card>
            <Card title="Business"><DetailList items={[['Industry', d.industry], ['Services provided', d.services], ['Assigned salesperson', d.assignedToName], ['Customer since', fmt.fullDateTime(d.createdAt)]]} /></Card>
            <Card title="Primary contact" subtitle="The person you speak to first">
              {contacts.data?.length ? (
                <select className={layout.input} aria-label="Primary contact" disabled={busy || d.archived} value={d.primaryContactId ?? ''} onChange={(e) => void setPrimary(e.target.value || null)}>
                  <option value="">None</option>{contacts.data.map((c) => <option key={c.id} value={c.id}>{c.fullName}</option>)}
                </select>
              ) : <p className={layout.muted}>Add a contact in the Contacts tab first.</p>}
            </Card>
          </div>
        ) : tab === 'notes' ? <Card title="Internal notes"><p className={layout.notes}>{d.notes || 'No notes yet. Edit the customer to add some.'}</p></Card>
          : <CrmList key={tab} embedded kind={tab as 'contacts' | 'deals' | 'activities'} fixed={tab === 'activities' ? { relatedId: id } : { customerId: id }} labels={{ customerIdLabel: d.name, relatedIdLabel: d.name }} />}
      </Tabs>
    </>
  );
}
