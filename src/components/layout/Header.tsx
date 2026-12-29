'use client';
import { Menu } from 'lucide-react';
import Link from 'next/link';
import { IconButton } from '@/components/common/Button';
import { useSession } from '@/context/SessionContext';
import { DEFAULT_LOGO } from '@/lib/brand';
import type { ModuleName } from '@/types';
import styles from './Header.module.css';
import { MODULE_ICON } from './navigation';
import { Notifications } from './Notifications';
import { SearchBox } from './SearchBox';

export function Header({ module, navigationOpen, onMenu, onSwitch }: { module?: ModuleName; navigationOpen: boolean; onMenu: () => void; onSwitch: (m: ModuleName) => void }) {
  const { settings, logo, modules, user } = useSession();

  return (
    <header className={`${styles.header} no-print`}>
      <div className={styles.brand}>
        <span className={styles.menu}><IconButton icon={Menu} label="Open navigation" onClick={onMenu} /></span>
        <Link href="/" className={styles.company} data-navigation-open={navigationOpen || undefined} aria-label={`${settings.companyName} home`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a data URL or a small SVG */}
          <img src={logo ?? DEFAULT_LOGO} alt="" />
          <span className={styles.name}>{settings.companyName}</span>
        </Link>
      </div>
      <nav aria-label="Module" className={styles.switch}>
        {(['hrms', 'crm'] as const).map((m) => {
          const Icon = MODULE_ICON[m];
          const allowed = modules.includes(m);
          return <button key={m} type="button" data-module={m} aria-current={m === module ? 'true' : undefined} disabled={!allowed} title={allowed ? undefined : `You do not have access to ${m.toUpperCase()}`} onClick={() => onSwitch(m)}><Icon size={16} aria-hidden />{m.toUpperCase()}</button>;
        })}
      </nav>
      <div className={styles.tools}>
        {module && <SearchBox key={module} module={module} />}
        <Notifications disabled={user.mustChangePassword} />
      </div>
    </header>
  );
}
