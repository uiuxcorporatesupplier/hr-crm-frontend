'use client';
import { useMemo, useState } from 'react';
import { BadgeCheck, BriefcaseBusiness, CircleUserRound, RefreshCw, UserCog, UserPlus, Users, UserX } from 'lucide-react';
import { Button, IconButton } from '@/components/common/Button';
import { DataTable, cell } from '@/components/common/DataTable';
import { Dialog } from '@/components/common/Dialog';
import { Avatar, Badge, DetailList, Loaded, PageHeader, StatCard } from '@/components/common/Display';
import { Tabs } from '@/components/common/Tabs';
import { useFeedback } from '@/context/FeedbackContext';
import { useAction } from '@/hooks/useAction';
import { useApi } from '@/hooks/useApi';
import { useList } from '@/hooks/useList';
import { label } from '@/lib/labels';
import { api } from '@/services/api';
import type { Row } from '@/components/operations/Operations';
import { CredentialsDialog, UserForm, type NewCredentials } from './Users';
import styles from './HRManagers.module.css';

type Overview = { totalHr: number; activeHr: number; totalManagers: number; activeManagers: number; inactiveAccounts: number; assignedDepartments: number };
type LogRow = { id: string; actorId: string; actorName: string; action: string; entity: string; entityId: string; summary: string; fields: string[]; createdAt: string };
const tabs = [{ id: 'all', label: 'All accounts' }, { id: 'HR', label: 'HR accounts' }, { id: 'MANAGER', label: 'Manager accounts' }, { id: 'activity', label: 'Activity logs' }];
const roleOptions = [{ value: 'HR', label: 'HR' }, { value: 'MANAGER', label: 'Manager' }];

export function HRManagers() {
  const { confirm } = useFeedback();
  const { run } = useAction();
  const [tab, setTab] = useState('all');
  const [edit, setEdit] = useState<Row | null | undefined>();
  const [view, setView] = useState<Row | null>(null);
  const [credentials, setCredentials] = useState<NewCredentials | null>(null);
  const [newRole, setNewRole] = useState<'HR' | 'MANAGER'>('HR');
  const overview = useApi<Overview>('/users/overview');
  const accounts = useList<Row>('/users', { sort: 'displayName:asc', limit: 100 });
  const logs = useList<LogRow>('/audit-logs', { sort: 'createdAt:desc', limit: 100 });
  const users = useMemo(() => accounts.rows.filter((u) => u.roles?.includes('HR') || u.roles?.includes('MANAGER')), [accounts.rows]);
  const actors = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const hrManagerLogs = useMemo(() => logs.rows.filter((log) => actors.has(log.actorId)), [actors, logs.rows]);
  const create = (role: 'HR' | 'MANAGER') => { setNewRole(role); setEdit(null); };

  const toggle = async (u: Row) => {
    const confirmed = await confirm(u.active
      ? { title: `Deactivate ${u.displayName}?`, message: 'This signs the account out and blocks future sign-ins. Their company records remain.', confirmLabel: 'Deactivate', danger: true }
      : { title: `Activate ${u.displayName}?`, message: 'This allows the account to sign in again.', confirmLabel: 'Activate' });
    if (confirmed && await run(() => api('PATCH', `/users/${u.id}`, { active: !u.active }), u.active ? 'Account deactivated.' : 'Account activated.')) { accounts.reload(); overview.reload(); }
  };

  return <div className={styles.page}>
    <PageHeader title="HR / Managers" subtitle="Manage HR and manager accounts, access status, and their recorded activity.">
      <Button icon={UserPlus} onClick={() => create('HR')}>Add HR</Button>
      <Button variant="secondary" icon={UserPlus} onClick={() => create('MANAGER')}>Add manager</Button>
    </PageHeader>
    <Loaded state={overview}>
      {(s) => <div className={styles.stats}>
        <StatCard icon={Users} label="HR accounts" value={s.totalHr} note={`${s.activeHr} active`} />
        <StatCard icon={UserCog} label="Managers" value={s.totalManagers} note={`${s.activeManagers} active`} />
        <StatCard icon={UserX} label="Inactive accounts" value={s.inactiveAccounts} />
        <StatCard icon={BriefcaseBusiness} label="Assigned departments" value={s.assignedDepartments} />
      </div>}
    </Loaded>
    <section className={styles.panel}>
      <Tabs tabs={tabs} active={tab} onChange={(id) => { setTab(id); accounts.setFilter('role', id === 'HR' || id === 'MANAGER' ? id : ''); }} label="HR and manager account views">
        {tab === 'activity' ? <DataTable list={{ ...logs, rows: hrManagerLogs, total: hrManagerLogs.length, hasNext: false }} label="HR and manager activity" searchPlaceholder="Search activity" filters={[{ key: 'entity', label: 'Module', options: [{ value: 'employees', label: 'Employees' }, { value: 'attendance', label: 'Attendance' }, { value: 'leaves', label: 'Leave' }, { value: 'payroll', label: 'Payroll' }, { value: 'tasks', label: 'Tasks' }, { value: 'users', label: 'Accounts' }] }]} toolbar={<IconButton icon={RefreshCw} label="Refresh activity" onClick={logs.reload} />} empty={{ title: 'No HR or manager activity found', message: 'Activity appears here after these accounts perform audited actions.' }} columns={[
          { header: 'Actor', render: (r) => <span className={cell.person}><Avatar name={r.actorName} size={30} /><span><strong>{r.actorName}</strong><small>{label((actors.get(r.actorId)?.roles?.[0] as string | undefined) ?? '')}</small></span></span> },
          { header: 'Action', render: (r) => label(r.action) },
          { header: 'Module', render: (r) => label(r.entity) },
          { header: 'Record', render: (r) => r.entityId },
          { header: 'Description', render: (r) => r.summary },
          { header: 'Result', render: () => <Badge code="success" text="Recorded" /> },
          { header: 'Time', render: (r) => r.createdAt ? new Date(r.createdAt).toLocaleString() : '—', secondary: true },
        ]} /> : <DataTable list={accounts} label="HR and manager accounts" searchPlaceholder="Search accounts" filters={[
          { key: 'role', label: 'Role', options: roleOptions },
          { key: 'active', label: 'Status', options: [{ value: 'true', label: 'Active' }, { value: 'false', label: 'Inactive' }] },
        ]} toolbar={<IconButton icon={RefreshCw} label="Refresh accounts" onClick={() => { accounts.reload(); overview.reload(); }} />} empty={{ title: 'No accounts found', message: 'Create an HR or manager account to get started.' }} columns={[
          { header: 'Account', render: (u) => <span className={cell.person}><Avatar name={u.displayName} size={32} /><span><strong>{u.displayName}</strong><small>{u.email}</small></span></span>, sort: 'displayName' },
          { header: 'Login ID', render: (u) => u.loginId ?? 'Legacy account' },
          { header: 'Role', render: (u) => (u.roles ?? []).filter((r: string) => r === 'HR' || r === 'MANAGER').map((r: string) => label(r)).join(', ') || '—' },
          { header: 'Department', render: (u) => u.departmentName ?? 'Not assigned', secondary: true },
          { header: 'Assigned team', render: (u) => `${u.teamMemberCount ?? 0} team members`, secondary: true },
          { header: 'Status', render: (u) => <Badge code={u.active ? 'active' : 'inactive'} /> },
          { header: 'Last login', render: (u) => u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : 'Not recorded', secondary: true },
          { header: 'Created', render: (u) => u.createdAt ? new Date(u.createdAt).toLocaleDateString() : '—', secondary: true },
        ]} actions={(u) => <><IconButton icon={CircleUserRound} label={`View ${u.displayName}`} onClick={() => setView(u)} /><IconButton icon={BadgeCheck} label={`Edit ${u.displayName}`} onClick={() => setEdit(u)} /><IconButton icon={u.active ? UserX : BadgeCheck} label={`${u.active ? 'Deactivate' : 'Activate'} ${u.displayName}`} onClick={() => void toggle(u)} /></>} />}
      </Tabs>
    </section>
    {edit !== undefined && <UserForm record={edit ?? undefined} initialRole={newRole} allowedRoles={roleOptions.map((r) => r.value)} onClose={() => setEdit(undefined)} onSaved={() => { accounts.reload(); overview.reload(); }} onCredentials={setCredentials} />}
    {credentials && <CredentialsDialog credentials={credentials} onClose={() => setCredentials(null)} />}
    {view && <Dialog open title="Account details" onClose={() => setView(null)}><DetailList items={[
      ['Name', view.displayName], ['Login ID', view.loginId ?? 'Legacy account'], ['Email', view.email], ['Role', (view.roles ?? []).map((r: string) => label(r)).join(', ')], ['Department', view.departmentName ?? 'Not assigned'], ['Team members', String(view.teamMemberCount ?? 0)], ['Status', view.active ? 'Active' : 'Inactive'], ['Last login', view.lastLoginAt ? new Date(view.lastLoginAt).toLocaleString() : 'Not recorded'], ['Created', view.createdAt ? new Date(view.createdAt).toLocaleString() : 'Not recorded'],
    ]} /></Dialog>}
  </div>;
}
