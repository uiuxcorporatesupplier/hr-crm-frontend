'use client';
import { Bell } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { useSession } from '@/context/SessionContext';
import { useApi } from '@/hooks/useApi';
import { api } from '@/services/api';
import styles from './Notifications.module.css';
import { useDismiss } from './useDismiss';

interface Data { items: { id: string; title: string; body: string; link: string; readAt: string | null; createdAt: string }[]; unread: number; reminders: { overdue: number; today: number } }

export function Notifications({ disabled = false }: { disabled?: boolean }) {
  const { fmt } = useSession();
  const router = useRouter();
  const { data, error, reload } = useApi<Data>(disabled ? null : '/notifications');
  const extra = useApi<{id:string;title:string;link:string}[]>(disabled ? null : '/operations/reminders');
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useDismiss(box, open, () => setOpen(false));


  const reminders = data?.reminders ?? { overdue: 0, today: 0 };
  const count = (extra.data?.length ?? 0) + (data?.unread ?? 0) + (reminders.overdue ? 1 : 0);
  const go = (link: string) => { setOpen(false); router.push(link); };
  const openItem = (n: Data['items'][number]) => { go(n.link); if (!n.readAt) void api('POST', `/notifications/${n.id}/read`).then(reload, () => undefined); };
  return (
    <div ref={box} className={styles.box}>
      <button type="button" className={styles.bell} disabled={disabled} aria-expanded={open} aria-label={count ? `Notifications, ${count} new` : 'Notifications'} onClick={() => { setOpen((o) => !o); if (!open) { reload(); extra.reload(); } }}>
        <Bell size={19} aria-hidden />{count > 0 && <span>{count > 9 ? '9+' : count}</span>}
      </button>
      {open && (
        <div className={styles.panel}>
          <header><h2>Notifications</h2>{Boolean(data?.unread) && <button type="button" onClick={() => void api('POST', '/notifications/read-all').then(reload, reload)}>Mark all as read</button>}</header>
          <ul>
            {reminders.overdue > 0 && <li><button type="button" className={styles.unread} onClick={() => go('/crm/activities?view=overdue')}><strong>{reminders.overdue} overdue follow-up{reminders.overdue > 1 ? 's' : ''}</strong><small>Review and complete them</small></button></li>}
            {reminders.today > 0 && <li><button type="button" onClick={() => go('/crm/activities?view=today')}><strong>{reminders.today} follow-up{reminders.today > 1 ? 's' : ''} due today</strong></button></li>}
            {extra.data?.map(n => <li key={n.id}><button type="button" onClick={() => go(n.link)}><strong>{n.title}</strong><small>Announcement or due reminder</small></button></li>)}
            {data?.items.map((n) => <li key={n.id}><button type="button" className={n.readAt ? undefined : styles.unread} onClick={() => openItem(n)}><strong>{n.title}</strong><span>{n.body}</span><small>{fmt.dateTime(n.createdAt)}</small></button></li>)}
          </ul>
          {error ? <p>{error}</p> : data && !data.items.length && !extra.data?.length && !reminders.overdue && !reminders.today && <p>You have no notifications.</p>}
        </div>
      )}
    </div>
  );
}
