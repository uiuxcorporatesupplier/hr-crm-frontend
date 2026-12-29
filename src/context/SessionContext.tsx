'use client';
import { setupListeners } from '@reduxjs/toolkit/query';
import { onAuthStateChanged } from 'firebase/auth';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Provider } from 'react-redux';
import { formatters, type Formatters } from '@/lib/format';
import { ApiRequestError, get, messageOf, WRITE_EVENT } from '@/services/api';
import { firebaseAuth, logout } from '@/services/firebase';
import { isResource } from '@/store/cachePolicy';
import { preferences, readPreferences, savePreferences } from '@/store/preferences';
import { invalidateResource } from '@/store/queries';
import { accessScope, clearPrivateData, makeStore, sessionActions, useAppDispatch, useAppSelector } from '@/store/store';
import type { ModuleName, Session } from '@/types';

const Refresh = createContext<(() => Promise<void>) | null>(null);
const project = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? 'local';

export function SessionProvider({ children }: { children: ReactNode }) {
  const [store] = useState(makeStore);
  const pending = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    const user = firebaseAuth().currentUser;
    if (!user) return;
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    const current = () => !controller.signal.aborted && firebaseAuth().currentUser === user;
    try {
      const session = await get<Session>('/auth/me', controller.signal);
      if (!current()) return;
      if (session.user.uid !== user.uid) throw new Error('Account mismatch. Sign in again.');
      const previous = store.getState().account.session;
      if (previous && accessScope(previous) !== accessScope(session)) clearPrivateData(store);
      store.dispatch(sessionActions.ready(session));
    } catch (error) {
      if (!current()) return;
      const denied = error instanceof ApiRequestError && (error.status === 401 || error.status === 403);
      // A temporary connection issue must not discard an open form on background refresh.
      if (!denied && store.getState().account.status === 'ready') return;
      store.dispatch(sessionActions.failed(messageOf(error)));
      clearPrivateData(store);
      if (denied) await logout();
    } finally {
      if (pending.current === controller) pending.current = null;
    }
  }, [store]);

  useEffect(() => {
    const stopListeners = setupListeners(store.dispatch);
    const unsubscribe = onAuthStateChanged(firebaseAuth(), user => {
      pending.current?.abort();
      store.dispatch(user ? sessionActions.loading() : sessionActions.signedOut());
      clearPrivateData(store);
      store.dispatch(preferences.actions.reset());
      if (!user) return;
      try {
        store.dispatch(preferences.actions.restore(readPreferences(localStorage, project, user.uid)));
      } catch { /* Private browsing can disable storage entirely. */ }
      void refresh();
    });
    let last = store.getState().preferences;
    const stopSaving = store.subscribe(() => {
      const { account, preferences: value } = store.getState();
      if (last === value) return;
      last = value;
      if (account.session) {
        try { savePreferences(localStorage, project, account.session.user.uid, value); }
        catch { /* Continue with in-memory preferences if storage is unavailable. */ }
      }
    });

    const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(`company:changes:${project}`) : null;
    const invalidate = (resource: unknown, remote: boolean) => {
      if (!isResource(resource) || !store.getState().account.session) return;
      store.dispatch(invalidateResource(resource));
      if (resource === 'users' || resource === 'lifecycle' || (remote && resource === 'settings')) void refresh();
    };
    if (channel) channel.onmessage = event => invalidate(event.data, true);
    const wrote = (event: Event) => {
      const resource: unknown = (event as CustomEvent).detail;
      if (!isResource(resource)) return;
      invalidate(resource, false);
      channel?.postMessage(resource);
    };
    const recheck = () => {
      if (!document.hidden && !pending.current && store.getState().account.session) void refresh();
    };
    window.addEventListener(WRITE_EVENT, wrote);
    document.addEventListener('visibilitychange', recheck);
    window.addEventListener('online', recheck);
    const timer = setInterval(recheck, 120_000);
    return () => {
      pending.current?.abort();
      clearInterval(timer);
      window.removeEventListener(WRITE_EVENT, wrote);
      document.removeEventListener('visibilitychange', recheck);
      window.removeEventListener('online', recheck);
      channel?.close();
      unsubscribe();
      stopSaving();
      stopListeners();
    };
  }, [refresh, store]);

  return <Provider store={store}><Refresh value={refresh}>{children}</Refresh></Provider>;
}

export function useSessionState() {
  const refresh = useContext(Refresh);
  const account = useAppSelector(s => s.account);
  const dispatch = useAppDispatch();
  const clearMessage = useCallback(() => { dispatch(sessionActions.clearMessage()); }, [dispatch]);
  if (!refresh) throw new Error('SessionProvider is missing');
  return { ...account, refresh, clearMessage };
}

export function useSession(): Session & { can: (permission: string) => boolean; modules: ModuleName[]; fmt: Formatters; refresh: () => Promise<void> } {
  const { session, refresh } = useSessionState();
  return useMemo(() => {
    if (!session) throw new Error('useSession needs a signed-in user');
    const can = (p: string) => session.user.permissions.includes(p);
    return { ...session, can, modules: (['hrms', 'crm'] as const).filter((m) => can(`${m}.access`)), fmt: formatters(session.settings), refresh };
  }, [session, refresh]);
}

export function lastModule(saved: ModuleName | null, allowed: ModuleName[]): ModuleName | undefined {
  return allowed.find(m => m === saved) ?? allowed[0];
}
