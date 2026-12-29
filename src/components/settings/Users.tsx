'use client';
import { Copy, Eye, EyeOff, KeyRound, Mail, Pencil, UserCheck, UserPlus, UserX } from 'lucide-react';
import { useState } from 'react';
import { Button, IconButton } from '@/components/common/Button';
import { DataTable, cell } from '@/components/common/DataTable';
import { Dialog } from '@/components/common/Dialog';
import { Badge } from '@/components/common/Display';
import { RecordForm, withoutEmpty } from '@/components/common/RecordForm';
import type { Row } from '@/components/operations/Operations';
import { useFeedback } from '@/context/FeedbackContext';
import { useSession } from '@/context/SessionContext';
import { useAction } from '@/hooks/useAction';
import { useApi } from '@/hooks/useApi';
import { useList } from '@/hooks/useList';
import { ROLES, label } from '@/lib/labels';
import { api } from '@/services/api';
import { requestPasswordReset } from '@/services/firebase';
import layout from '@/styles/layout.module.css';
import styles from './Settings.module.css';

export interface NewCredentials { name: string; email: string; role: string; loginId: string; temporaryPassword: string }

const ROLE_HELP: Record<string, string> = {
  ADMIN: 'Full company access, account management and settings', HR: 'Employee records, attendance, leave and payroll', MANAGER: 'Assigned team, projects and authorized CRM work',
  EMPLOYEE: 'Personal profile, attendance, leave, salary and tasks',
};

export function Users() {
  const { user: me } = useSession();
  const { confirm } = useFeedback();
  const { run } = useAction();
  const list = useList<Row>('/users', { sort: 'displayName:asc' });
  const [edit, setEdit] = useState<Row | null | undefined>();
  const [link, setLink] = useState<{ name: string; url: string } | null>(null);
  const [credentials, setCredentials] = useState<NewCredentials | null>(null);
  const toggle = async (u: Row) => {
    const answer = await confirm(u.active
      ? { title: `Deactivate ${u.displayName}?`, message: 'They are signed out and cannot sign in again until you activate the account. Their records are kept.', confirmLabel: 'Deactivate', danger: true }
      : { title: `Activate ${u.displayName}?`, message: 'They will be able to sign in again.', confirmLabel: 'Activate' });
    if (answer && await run(() => api('PATCH', `/users/${u.id}`, { active: !u.active }), u.active ? 'Account deactivated.' : 'Account activated.')) list.reload();
  };
  return (
    <>
      <DataTable list={list} label="Users" toolbar={<Button size="sm" icon={UserPlus} onClick={() => setEdit(null)}>Create user</Button>} filters={[{ key: 'active', label: 'Account', options: [{ value: 'true', label: 'Active' }, { value: 'false', label: 'Inactive' }] }]} empty={{ title: 'No users' }}
        columns={[
          { header: 'Name', render: (u) => <><span className={cell.strong}>{u.displayName}</span><span className={cell.sub}>{u.email}</span></> },
          { header: 'Login ID', render: (u) => u.loginId ?? 'Legacy account' },
          { header: 'Roles', render: (u) => u.roles.map((r: string) => label(r)).join(', ') },
          { header: 'Employee record', render: (u) => u.employeeName ?? '—', secondary: true },
          { header: 'Account', render: (u) => <Badge code={u.active ? 'active' : 'inactive'} /> },
        ]}
        actions={(u) => (
          <>
            <IconButton icon={Pencil} label={`Edit ${u.displayName}`} onClick={() => setEdit(u)} />
            {u.active && <IconButton icon={Mail} label={`Email a password link to ${u.displayName}`} onClick={() => void run(() => requestPasswordReset(u.email), `Password email sent to ${u.email}.`)} />}
            {u.active && <IconButton icon={KeyRound} label={`Get a password link for ${u.displayName}`} onClick={() => void run(async () => setLink({ name: u.displayName, url: (await api<{ link: string }>('POST', `/users/${u.id}/password-link`)).data.link }))} />}
            {u.id !== me.uid && <IconButton icon={u.active ? UserX : UserCheck} label={`${u.active ? 'Deactivate' : 'Activate'} ${u.displayName}`} onClick={() => void toggle(u)} />}
          </>
        )} />
      {edit !== undefined && <UserForm record={edit ?? undefined} onClose={() => setEdit(undefined)} onSaved={list.reload} onCredentials={setCredentials} />}
      {credentials && <CredentialsDialog credentials={credentials} onClose={() => setCredentials(null)} />}
      {link && (
        <Dialog open title="Password link" onClose={() => setLink(null)}>
          <div className={layout.stack}>
            <p>Send this only to {link.name}. Anyone who has it can choose the password for this account.</p>
            <textarea className={styles.link} aria-label="Password link" readOnly rows={4} value={link.url} onFocus={(e) => e.target.select()} />
            <div><Button icon={Copy} onClick={() => run(() => navigator.clipboard.writeText(link.url), 'Link copied.')}>Copy link</Button></div>
          </div>
        </Dialog>
      )}
    </>
  );
}

export function UserForm({ record, onClose, onSaved, onCredentials, allowedRoles = ROLES, initialRole = 'EMPLOYEE' }: { record?: Row; onClose: () => void; onSaved: () => void; onCredentials?: (value: NewCredentials) => void; allowedRoles?: readonly string[]; initialRole?: string }) {
  const employees = useApi<{ id: string; name: string; code: string }[]>('/hrms/employees/options').data ?? [];
  const [roles, setRoles] = useState<string[]>(record?.roles ?? [initialRole]);
  const choices = employees.map((e) => ({ value: e.id, label: `${e.name} (${e.code})` }));
  if (record?.employeeId && !choices.some((c) => c.value === record.employeeId)) choices.unshift({ value: record.employeeId, label: record.employeeName ?? 'Current employee record' });
  return (
    <RecordForm title={record ? 'Edit user' : 'Create user'} initial={record} submitLabel={record ? 'Save changes' : 'Create user'} successMessage={record ? 'User updated.' : 'User created.'} onClose={onClose} onSaved={onSaved}
      fields={[
        { name: 'displayName', label: 'Name', required: true, max: 120 }, ...(record ? [] : [{ name: 'email', label: 'Email', type: 'email' as const, required: true, help: 'A link to choose a password is sent to this address.' }]),
        ...(record ? [] : [{ name: 'temporaryPassword', label: 'Temporary password', type: 'password' as const, help: 'Leave blank to generate a strong one time password.' }]),
        { name: 'employeeId', label: 'Employee record', type: 'select', options: choices, help: 'Needed for attendance, leave, salary and tasks.' },
      ]}
      onSubmit={async (v) => {
        if (!roles.length) throw new Error('Choose at least one role.');
        if (record) await api('PATCH', `/users/${record.id}`, { ...v, roles });
        else {
          const created = await api<{ id: string; loginId: string; temporaryPassword: string }>('POST', '/users', { ...withoutEmpty(v), roles });
          onCredentials?.({ name: String(v.displayName), email: String(v.email), role: roles.map(label).join(', '), loginId: created.data.loginId, temporaryPassword: created.data.temporaryPassword });
        }
      }}>
      <fieldset className={styles.checks} data-stacked>
        <legend>Roles</legend>
        {allowedRoles.map((r) => <label key={r}><input type="radio" name="account-role" checked={roles.includes(r)} onChange={() => setRoles([r])} /><span>{label(r)}<small>{ROLE_HELP[r]}</small></span></label>)}
      </fieldset>
    </RecordForm>
  );
}

export function CredentialsDialog({ credentials, onClose }: { credentials: NewCredentials; onClose: () => void }) {
  const { run } = useAction();
  const [show, setShow] = useState(false);
  const text = `Name: ${credentials.name}\nRole: ${credentials.role}\nLogin ID: ${credentials.loginId}\nEmail: ${credentials.email}\nTemporary password: ${credentials.temporaryPassword}`;
  return <Dialog open title="Account created · save these credentials" onClose={onClose}>
    <div className={layout.stack}>
      <p className={styles.help}>This password is shown once. Share it privately and ask the user to change it after signing in.</p>
      <dl className={styles.credentialList}><div><dt>Name</dt><dd>{credentials.name}</dd></div><div><dt>Role</dt><dd>{credentials.role}</dd></div><div><dt>Login ID</dt><dd>{credentials.loginId}</dd></div><div><dt>Email</dt><dd>{credentials.email}</dd></div></dl>
      <label className={styles.credentialPassword}><span>Temporary password</span><input readOnly value={show ? credentials.temporaryPassword : '••••••••••••••••'} aria-label="Temporary password" /><IconButton icon={show ? EyeOff : Eye} label={show ? 'Hide temporary password' : 'Show temporary password'} onClick={() => setShow((current) => !current)} /></label>
      <div className={styles.credentialActions}><Button icon={Copy} onClick={() => run(() => navigator.clipboard.writeText(text), 'Credentials copied.')}>Copy credentials</Button><Button variant="secondary" onClick={onClose}>Done</Button></div>
    </div>
  </Dialog>;
}
