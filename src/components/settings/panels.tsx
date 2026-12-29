'use client';
import { Banknote, BriefcaseBusiness, Download, Handshake, ListTodo, Pencil, PhoneCall, Plus, Trash2, Upload, Users } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button, IconButton } from '@/components/common/Button';
import { DataTable, SimpleTable, cell } from '@/components/common/DataTable';
import { Badge, Card, DetailList, EmptyState, Loaded, StatCard } from '@/components/common/Display';
import { RecordForm, type FormField } from '@/components/common/RecordForm';
import type { Row } from '@/components/operations/Operations';
import { useFeedback } from '@/context/FeedbackContext';
import { useSession } from '@/context/SessionContext';
import { useAction } from '@/hooks/useAction';
import { useApi } from '@/hooks/useApi';
import { useList } from '@/hooks/useList';
import { DEFAULT_LOGO } from '@/lib/brand';
import { label } from '@/lib/labels';
import { api, download } from '@/services/api';
import layout from '@/styles/layout.module.css';
import styles from './Settings.module.css';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function Overview() {
  const state = useApi<{ employees: number; activeCustomers: number; pendingTasks: number; upcomingFollowUps: number; openDeals: number; wonThisMonth: number }>('/settings/overview');
  const { fmt } = useSession();
  return (
    <Loaded state={state}>{(d) => (
      <div className={`${layout.three} ${layout.fill}`}>
        <StatCard icon={Users} label="Active employees" value={d.employees} />
        <StatCard icon={BriefcaseBusiness} label="Active customers" value={d.activeCustomers} />
        <StatCard icon={ListTodo} tone="warning" label="Pending tasks" value={d.pendingTasks} />
        <StatCard icon={PhoneCall} label="Upcoming follow-ups" value={d.upcomingFollowUps} />
        <StatCard icon={Handshake} label="Open deals" value={d.openDeals} />
        <StatCard icon={Banknote} tone="success" label="Won this month" value={fmt.money(d.wonThisMonth)} note="Deal value, not confirmed payment" />
      </div>
    )}</Loaded>
  );
}

const readFile = (file: File) => new Promise<string>((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result)); r.onerror = () => reject(new Error('The file could not be read.')); r.readAsDataURL(file); });

export function Company() {
  const { settings, logo, refresh } = useSession();
  const { run, busy } = useAction();
  const [editing, setEditing] = useState<'profile' | 'rules' | null>(null);
  const [days, setDays] = useState<number[]>([]);
  const picker = useRef<HTMLInputElement>(null);
  const saveLogo = (load: () => Promise<string | null>, message: string) => run(async () => { await api('PUT', '/settings/logo', { logo: await load() }); await refresh(); }, message);
  const profile: FormField[] = [
    { name: 'companyName', label: 'Company name', required: true, max: 120 }, { name: 'email', label: 'Company email', type: 'email', half: true }, { name: 'phone', label: 'Company phone', type: 'tel', half: true, max: 30 }, { name: 'address', label: 'Address', type: 'textarea', max: 500 },
    { name: 'currency', label: 'Currency', type: 'select', required: true, half: true, options: Intl.supportedValuesOf('currency').map((c) => ({ value: c, label: c })) },
    { name: 'timezone', label: 'Timezone', type: 'select', required: true, half: true, options: [...new Set([settings.timezone, ...Intl.supportedValuesOf('timeZone')])].map((z) => ({ value: z, label: z.replaceAll('_', ' ') })) },
  ];
  const rules: FormField[] = [
    { name: 'officeStart', label: 'Office opens', type: 'time', required: true, half: true }, { name: 'officeEnd', label: 'Office closes', type: 'time', required: true, half: true },
    { name: 'graceMinutes', label: 'Late after (minutes)', type: 'number', required: true, half: true, help: 'Minutes allowed after opening time' }, { name: 'halfDayMinutes', label: 'Half day below (minutes)', type: 'number', required: true, half: true, help: 'Shorter working time counts as a half day' },
    { name: 'casual', label: 'Casual leave (days a year)', type: 'number', required: true, half: true }, { name: 'sick', label: 'Sick leave (days a year)', type: 'number', required: true, half: true }, { name: 'paid', label: 'Paid leave (days a year)', type: 'number', required: true, half: true },
  ];
  return (
    <div className={layout.stack}>
      <Card title="Company profile" action={<Button size="sm" variant="secondary" icon={Pencil} onClick={() => setEditing('profile')}>Edit profile</Button>}>
        <DetailList items={[['Company name', settings.companyName], ['Email', settings.email], ['Phone', settings.phone], ['Address', settings.address], ['Currency', settings.currency], ['Timezone', settings.timezone.replaceAll('_', ' ')]]} />
      </Card>
      <Card title="Company logo" subtitle="Shown on the sign-in page, header and salary statements">
        <div className={styles.logo}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a data URL or a small SVG */}
          <img src={logo ?? DEFAULT_LOGO} alt="Current company logo" />
          <div>
            <input ref={picker} className="sr-only" tabIndex={-1} type="file" aria-label="Company logo file" accept="image/png,image/jpeg,image/webp" onChange={(e) => {
              const file = e.target.files?.[0]; e.target.value = '';
              if (file) void saveLogo(async () => { if (file.size > 200_000) throw new Error('Choose an image under 200 KB.'); return readFile(file); }, 'Logo updated.');
            }} />
            <div className={layout.row}>
              <Button size="sm" variant="secondary" icon={Upload} busy={busy} onClick={() => picker.current?.click()}>Upload a different logo</Button>
              {logo && <Button size="sm" variant="ghost" disabled={busy} onClick={() => void saveLogo(async () => null, 'The standard Abior logo is used again.')}>Use the standard logo</Button>}
            </div>
            <p className={layout.muted}>PNG, JPEG or WebP, up to 200 KB</p>
          </div>
        </div>
      </Card>
      <Card title="Working time and leave" action={<Button size="sm" variant="secondary" icon={Pencil} onClick={() => { setDays(settings.workingDays); setEditing('rules'); }}>Edit rules</Button>}>
        <DetailList items={[
          ['Working days', settings.workingDays.map((d) => DAYS[d]!.slice(0, 3)).join(', ')], ['Office hours', `${settings.officeStart} to ${settings.officeEnd}`], ['Late after', `${settings.graceMinutes} minutes`], ['Half day below', `${settings.halfDayMinutes} minutes`],
          ['Casual leave', `${settings.leaveAllowances.casual} days a year`], ['Sick leave', `${settings.leaveAllowances.sick} days a year`], ['Paid leave', `${settings.leaveAllowances.paid} days a year`],
        ]} />
      </Card>
      {editing === 'profile' && <RecordForm title="Edit company profile" fields={profile} initial={settings} submitLabel="Save changes" successMessage="Company profile updated." onClose={() => setEditing(null)} onSaved={() => void refresh()} onSubmit={(v) => api('PATCH', '/settings', v)} />}
      {editing === 'rules' && (
        <RecordForm title="Edit working time and leave" fields={rules} initial={{ ...settings, ...settings.leaveAllowances }} submitLabel="Save changes" successMessage="Working time and leave updated." onClose={() => setEditing(null)} onSaved={() => void refresh()}
          onSubmit={async ({ casual, sick, paid, ...v }) => { if (!days.length) throw new Error('Choose at least one working day.'); return api('PATCH', '/settings', { ...v, workingDays: [...days].sort(), leaveAllowances: { casual, sick, paid } }); }}>
          <fieldset className={styles.checks}><legend>Working days</legend>{[1, 2, 3, 4, 5, 6, 0].map((d) => <label key={d}><input type="checkbox" checked={days.includes(d)} onChange={(e) => setDays((now) => (e.target.checked ? [...now, d] : now.filter((x) => x !== d)))} />{DAYS[d]}</label>)}</fieldset>
        </RecordForm>
      )}
    </div>
  );
}

export function NameList({ collection }: { collection: 'departments' | 'designations' }) {
  const session = useSession();
  const { confirm } = useFeedback();
  const { run } = useAction();
  const [editing, setEditing] = useState<{ id?: string; name?: string } | null>(null);
  const one = collection.slice(0, -1);
  const rows = session[collection].filter((d) => !d.archived);
  const add = <Button size="sm" icon={Plus} onClick={() => setEditing({})}>Add {one}</Button>;
  const remove = async (d: { id: string; name: string }) => {
    if (await confirm({ title: `Remove ${d.name}?`, message: `It can no longer be chosen for employees. A ${one} that is still in use cannot be removed.`, confirmLabel: 'Remove', danger: true }))
      await run(async () => { await api('DELETE', `/settings/${collection}/${d.id}`); await session.refresh(); }, `${label(one)} removed.`);
  };
  return (
    <Card flush title={label(collection)} action={add}>
      {rows.length ? <SimpleTable label={label(collection)} head={['Name', { text: 'Actions', right: true }]}>{rows.map((d) => <tr key={d.id}><td className={cell.strong}>{d.name}</td><td className={cell.right}><IconButton icon={Pencil} label={`Rename ${d.name}`} onClick={() => setEditing(d)} /><IconButton icon={Trash2} label={`Remove ${d.name}`} onClick={() => void remove(d)} /></td></tr>)}</SimpleTable>
        : <EmptyState title={`No ${collection} yet`} message={`Add ${collection} so they can be chosen for employees.`} />}
      {editing && <RecordForm title={editing.id ? `Rename ${one}` : `Add ${one}`} fields={[{ name: 'name', label: 'Name', required: true, max: 80 }]} initial={editing} successMessage={`${label(one)} saved.`} onClose={() => setEditing(null)} onSaved={() => void session.refresh()} onSubmit={(v) => api(editing.id ? 'PATCH' : 'POST', `/settings/${collection}${editing.id ? `/${editing.id}` : ''}`, v)} />}
    </Card>
  );
}

export function AuditLog() {
  const list = useList<Row>('/audit-logs', { sort: 'createdAt:desc' });
  const { fmt } = useSession();
  return <DataTable list={list} label="Audit history" exportPath="/audit-logs/export" empty={{ title: 'No history yet' }} columns={[{ header: 'When', render: (d) => fmt.fullDateTime(d.createdAt) }, { header: 'Who', render: (d) => d.actorName }, { header: 'Action', render: (d) => <Badge code={d.action} tone="neutral" /> }, { header: 'What happened', render: (d) => <>{d.summary}{d.fields?.length > 0 && <span className={cell.sub}>Changed: {d.fields.join(', ')}</span>}</> }]} />;
}

export function DataExport() {
  const { run, busy } = useAction();
  return (
    <Card title="Download all company data" subtitle="One JSON file with every record, including salaries">
      <div className={layout.stack}>
        <p>Keep the file somewhere private. Each download is recorded in the audit history. To export a single list, use Export CSV on its page. Files uploaded for candidates are listed here but not included; download them from the candidate.</p>
        <div><Button icon={Download} busy={busy} onClick={() => run(() => download('/settings/export'), 'Company data downloaded.')}>Download company data</Button></div>
        <p className={layout.muted}>This file is for reading and cannot be restored. For a backup you can restore, follow “Backup and restore” in the README.</p>
      </div>
    </Card>
  );
}
