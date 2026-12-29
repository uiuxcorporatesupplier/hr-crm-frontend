'use client';
import { ChevronRight, LockKeyhole } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { LinkButton } from '@/components/common/Button';
import { EmptyState } from '@/components/common/Display';
import { preferences } from '@/store/preferences';
import { useAppDispatch, useAppSelector } from '@/store/store';
import { lastModule, useSession } from '@/context/SessionContext';
import type { ModuleName } from '@/types';
import styles from './AppShell.module.css';
import { Header } from './Header';
import { breadcrumbs, permissionFor } from './navigation';
import { Sidebar } from './Sidebar';

export function AppShell({ children }: { children: ReactNode }) {
  const { modules, can, user } = useSession();
  const path = usePathname();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const collapsed = useAppSelector(s => s.preferences.collapsed);
  const saved = useAppSelector(s => s.preferences.module);
  const [menuOpen, setMenuOpen] = useState(false);

  const fromPath = path.startsWith('/hrms') ? 'hrms' : path.startsWith('/crm') ? 'crm' : null;
  const moduleName: ModuleName | undefined = fromPath ?? lastModule(saved, modules);
  const needed = permissionFor(path);
  const mustChangePassword = user.mustChangePassword;
  const allowed = mustChangePassword ? path === '/change-password' : (!fromPath || modules.includes(fromPath)) && (!needed || can(needed));

  useEffect(() => { if (fromPath && modules.includes(fromPath)) dispatch(preferences.actions.moduleSelected(fromPath)); }, [dispatch, fromPath, modules]);
  useEffect(() => {
    if (mustChangePassword && path !== '/change-password') router.replace('/change-password');
    else if (!mustChangePassword && path === '/change-password') router.replace('/');
  }, [mustChangePassword, path, router]);
  useEffect(() => setMenuOpen(false), [path]);
  // Dialogs render in the top layer inside body, so the accent has to be set there.
  useEffect(() => { document.body.dataset.module = moduleName ?? 'hrms'; }, [moduleName]);
  const toggle = () => dispatch(preferences.actions.toggleSidebar());

  const crumbs = breadcrumbs(path);
  return (
    <div className={styles.shell} data-module={moduleName} data-collapsed={collapsed || undefined}>
      <a href="#main" className={styles.skip}>Skip to content</a>
      <Header module={moduleName} navigationOpen={menuOpen} onMenu={() => setMenuOpen(true)} onSwitch={(m) => router.push(`/${m}/dashboard`)} />
      <Sidebar module={moduleName} collapsed={collapsed} open={menuOpen} onToggle={toggle} onClose={() => setMenuOpen(false)} />
      <main id="main" className={styles.main} tabIndex={-1}>
        <nav aria-label="Breadcrumb" className={`${styles.crumbs} no-print`}>
          <ol>{crumbs.map((c, i) => <li key={i}>{i > 0 && <ChevronRight size={14} aria-hidden />}{c.href ? <Link href={c.href}>{c.label}</Link> : <span aria-current="page">{c.label}</span>}</li>)}</ol>
        </nav>
        {allowed ? children : <EmptyState icon={LockKeyhole} title="You do not have access to this page" message="Ask the company owner if you need it." action={<LinkButton href="/" variant="secondary">Go to my dashboard</LinkButton>} />}
      </main>
    </div>
  );
}
