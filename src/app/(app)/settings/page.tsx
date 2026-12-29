'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { PageHeader } from '@/components/common/Display';
import { Tabs } from '@/components/common/Tabs';
import { AuditLog, Company, DataExport, NameList, Overview } from '@/components/settings/panels';
import { Users } from '@/components/settings/Users';

const TABS = [{ id: 'overview', label: 'Overview' }, { id: 'company', label: 'Company' }, { id: 'departments', label: 'Departments' }, { id: 'designations', label: 'Designations' }, { id: 'users', label: 'Users' }, { id: 'audit', label: 'Audit history' }, { id: 'export', label: 'Data export' }];

export default function SettingsPage() {
  const router = useRouter();
  const wanted = useSearchParams().get('tab');
  const tab = TABS.some((t) => t.id === wanted) ? wanted! : 'overview';
  return (
    <>
      <PageHeader title="Settings" subtitle="Company profile, people and data" />
      <Tabs label="Settings" tabs={TABS} active={tab} onChange={(id) => router.replace(`/settings?tab=${id}`, { scroll: false })}>
        {tab === 'overview' ? <Overview /> : tab === 'company' ? <Company /> : tab === 'departments' || tab === 'designations' ? <NameList key={tab} collection={tab} /> : tab === 'users' ? <Users /> : tab === 'audit' ? <AuditLog /> : <DataExport />}
      </Tabs>
    </>
  );
}
