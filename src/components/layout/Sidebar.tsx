'use client';
import { ChevronUp, LogOut, PanelLeftClose, PanelLeftOpen, Settings, UserRound, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { IconButton } from '@/components/common/Button';
import { Avatar } from '@/components/common/Display';
import { useSession } from '@/context/SessionContext';
import { DEFAULT_LOGO } from '@/lib/brand';
import { label } from '@/lib/labels';
import { logout } from '@/services/firebase';
import { useDismiss } from './useDismiss';
import type { ModuleName } from '@/types';
import { NAVIGATION, type NavItem } from './navigation';
import styles from './Sidebar.module.css';

interface Props { module?: ModuleName; collapsed: boolean; open: boolean; onToggle: () => void; onClose: () => void }

export function Sidebar({ module, collapsed, open, onToggle, onClose }: Props) {
  const { can, user, logo, settings } = useSession();
  const path = usePathname();
  const panel = useRef<HTMLElement>(null);
  const profilePanel = useRef<HTMLDivElement>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  useDismiss(profilePanel, profileOpen, () => setProfileOpen(false));
  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLElement>('button, a')?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { onClose(); setProfileOpen(false); } };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [open, onClose]);
  useEffect(() => { panel.current?.querySelector('nav a[aria-current]')?.scrollIntoView({ block: 'nearest' }); }, [path]);
  useEffect(() => { setProfileOpen(false); }, [path]);

  const item = ({ href, label: itemLabel, icon: Icon }: NavItem) => {
    const active = path === href || path.startsWith(`${href}/`);
    return <li key={href}><Link href={href} aria-current={active ? 'page' : undefined} title={collapsed ? itemLabel : undefined} onClick={onClose}><Icon size={18} aria-hidden /><span>{itemLabel}</span></Link></li>;
  };
  return <>
    {open && <div className={styles.overlay} onClick={onClose} aria-hidden />}
    <aside ref={panel} className={`${styles.sidebar} no-print`} data-open={open || undefined} data-collapsed={collapsed || undefined}>
      <div className={styles.brand}>
        <Link href="/" className={styles.brandLink} aria-label={`${settings.companyName} home`} title={settings.companyName} onClick={onClose}>
          {/* eslint-disable-next-line @next/next/no-img-element -- company logo may be a Firebase Storage URL */}
          <img src={logo ?? DEFAULT_LOGO} alt="" width="38" height="38" />
          <span><strong>{settings.companyName}</strong><small>{module === 'crm' ? 'CRM WORKSPACE' : 'HRMS WORKSPACE'}</small></span>
        </Link>
        <span className={styles.close}><IconButton icon={X} label="Close navigation" onClick={onClose} /></span>
        <span className={styles.desktopCollapse}><IconButton icon={collapsed ? PanelLeftOpen : PanelLeftClose} label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={onToggle} /></span>
      </div>
      <nav aria-label={module === 'crm' ? 'CRM' : 'HRMS'}>
        {module && NAVIGATION[module].map((section, i) => {
          const items = section.items.filter((x) => !x.perm || can(x.perm));
          return items.length > 0 && <div key={section.title ?? i} className={styles.section}>{section.title && <h2><span>{section.title}</span></h2>}<ul>{items.map(item)}</ul></div>;
        })}
      </nav>
      <div className={styles.footer}>
        <div className={styles.profile} ref={profilePanel}>
          {profileOpen && <div className={styles.profileMenu} role="menu" aria-label="Profile menu">
            <div className={styles.profileSummary}><strong>{user.displayName}</strong><small>{user.email}</small></div>
            <Link role="menuitem" href="/profile" onClick={() => { setProfileOpen(false); onClose(); }}><UserRound size={17} aria-hidden /><span>My profile</span></Link>
            {can('company.manage') && <Link role="menuitem" href="/settings" onClick={() => { setProfileOpen(false); onClose(); }}><Settings size={17} aria-hidden /><span>Settings</span></Link>}
            <button role="menuitem" type="button" onClick={() => void logout()}><LogOut size={17} aria-hidden /><span>Sign out</span></button>
          </div>}
          <button type="button" className={styles.profileButton} aria-expanded={profileOpen} aria-haspopup="menu" onClick={() => setProfileOpen(value => !value)} title={collapsed ? user.displayName : undefined}>
            <Avatar name={user.displayName} />
            <span className={styles.profileText}><strong>{user.displayName}</strong><small>{label(user.roles[0])}</small></span>
            <ChevronUp className={styles.profileChevron} size={16} aria-hidden />
          </button>
        </div>
      </div>
    </aside>
  </>;
}
