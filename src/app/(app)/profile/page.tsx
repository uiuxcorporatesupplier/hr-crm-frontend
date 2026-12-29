'use client';
import { KeyRound } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Card, DetailList, PageHeader } from '@/components/common/Display';
import { EmployeeProfile } from '@/components/hrms/EmployeeProfile';
import { useSession } from '@/context/SessionContext';
import { useAction } from '@/hooks/useAction';
import { label } from '@/lib/labels';
import { authMessage, requestPasswordReset } from '@/services/firebase';
import layout from '@/styles/layout.module.css';

export default function ProfilePage() {
  const { user, can } = useSession();
  const { busy, run } = useAction();
  const reset = () => run(() => requestPasswordReset(user.email).catch((e: unknown) => { throw new Error(authMessage(e)); }), `Password link sent to ${user.email}.`);
  return (
    <div className={layout.stack}>
      <PageHeader title="My profile" subtitle="Your account and employee details" />
      <Card title="Account" action={<Button variant="secondary" size="sm" icon={KeyRound} busy={busy} onClick={reset}>Change password</Button>}>
        <DetailList items={[['Name', user.displayName], ['Email', user.email], ['Roles', user.roles.map(label).join(', ')]]} />
      </Card>
      {user.employeeId && can('hrms.self') ? <div><EmployeeProfile employeeId={user.employeeId} /></div> : <Card title="Employee details"><p className={layout.empty}>Your account is not linked to an employee profile.</p></Card>}
    </div>
  );
}
