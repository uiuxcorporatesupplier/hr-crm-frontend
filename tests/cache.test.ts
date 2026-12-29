import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { readPreferences, savePreferences, preferences } from '../src/store/preferences';
import { accessScope, clearPrivateData, makeStore } from '../src/store/store';
import { canonicalPath, policy, resourceOf, affectedResources } from '../src/store/cachePolicy';
import { queries, invalidateResource } from '../src/store/queries';
import { firebaseAuth } from '../src/services/firebase';
import { api, WRITE_EVENT } from '../src/services/api';
import type { Session } from '../src/types';

test('persistence is allowlisted, per user and project, and resilient to corrupt storage', () => {
  const saved = new Map<string, string>();
  const storage = {
    getItem: (k: string) => saved.get(k) ?? null,
    setItem: (k: string, value: string) => saved.set(k, value),
  };
  const store = makeStore();
  store.dispatch(preferences.actions.moduleSelected('crm'));
  store.dispatch(preferences.actions.toggleSidebar());
  store.dispatch(preferences.actions.toggleBoard());
  store.dispatch(preferences.actions.listSorted({ path: '/hrms/employees', value: 'joiningDate:asc' }));
  store.dispatch(preferences.actions.listSorted({ path: '/hrms/employees?search=private', value: 'fullName:asc' }));
  store.dispatch(preferences.actions.listSorted({ path: '/hrms/tasks', value: 'fullName:asc' }));
  const input = { ...store.getState().preferences, token: 'private', roles: ['owner'], results: ['private'] };
  savePreferences(storage, 'a', 'one', input);
  assert.doesNotMatch([...saved.values()][0]!, /private|token|owner|results/);
  assert.deepEqual(readPreferences(storage, 'a', 'one'), {
    module: 'crm', collapsed: true, dealBoard: true, sorts: { '/hrms/employees': 'joiningDate:asc' },
  });
  assert.equal(readPreferences(storage, 'b', 'one').module, null);
  assert.equal(readPreferences(storage, 'a', 'two').collapsed, false);
  saved.set([...saved.keys()][0]!, 'broken');
  assert.equal(readPreferences(storage, 'a', 'one').dealBoard, false);
  assert.equal(readPreferences({getItem: () => { throw Error('blocked'); }}, 'a', 'one').module, null);
});

test('resource tags cover linked data, live widgets and protected reads', () => {
  assert.equal(resourceOf('/operations/options/employees'), 'employees');
  assert.equal(resourceOf('/crm/deals/board'), 'deals');
  assert.equal(resourceOf('/settings/logo'), 'settings');
  assert.ok(affectedResources('leads').includes('crm-dashboard'));
  assert.ok(affectedResources('payments').includes('invoices'));
  assert.ok(affectedResources('holidays').includes('attendance'));
  assert.ok(affectedResources('lifecycle').includes('hrms-dashboard'));
  assert.ok(policy('/notifications').pollingInterval > 0);
  assert.ok(policy('/notifications').skipPollingIfUnfocused);
  for (const path of ['/hrms/payroll', '/hrms/employees/1/salary', '/operations/reviews', '/operations/payments', '/users']) {
    assert.equal(policy(path).sensitive, true);
  }
  const user = { uid:'a', employeeId:'e', roles:['employee'], permissions:['hrms.access'] };
  const scope = (changes: object) => accessScope({ user: { ...user, ...changes } } as Session);
  assert.notEqual(scope({}), scope({ permissions: [] }));
  assert.notEqual(scope({}), scope({ employeeId: 'f' }));
});

test('real RTK Query store deduplicates reads, invalidates after successful writes and clears private data', async t => {
  process.env.NEXT_PUBLIC_FIREBASE_API_KEY = 'demo-key';
  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = 'demo-cache';
  const auth = firebaseAuth();
  await auth.authStateReady();
  const user = { uid: 'a', getIdToken: async () => 'test' };
  Object.defineProperty(auth, 'currentUser', { configurable:true, get: () => user });
  const store = makeStore();
  const events = new EventTarget();
  Object.defineProperty(globalThis,'window',{ configurable:true, value:events });
  t.after(() => {
    clearPrivateData(store);
    Reflect.deleteProperty(globalThis,'window');
    Reflect.deleteProperty(auth,'currentUser');
  });
  events.addEventListener(WRITE_EVENT, event => store.dispatch(invalidateResource((event as CustomEvent).detail)));
  const reads: string[] = [];
  let rejectWrite = true;
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    assert.equal(init.cache, 'no-store');
    if (init.method === 'GET') {
      reads.push(url);
      if (url.endsWith('slow')) await delay(20);
    } else if (rejectWrite) return Response.json({ error:{code:'CONFLICT', message:'Duplicate'} }, {status:409});
    return Response.json({success:true, data:reads.length});
  });
  const { records, restricted } = queries.endpoints;
  const arg = (path: string) => ({uid:user.uid, path:canonicalPath(path)});
  const leads = arg('/crm/leads?limit=20&status=new');
  const first = store.dispatch(records.initiate(leads));
  const second = store.dispatch(records.initiate(arg('/crm/leads?status=new&limit=20')));
  await Promise.all([first.unwrap(), second.unwrap()]);
  assert.equal(reads.length,1);
  await store.dispatch(records.initiate(leads)).unwrap();
  assert.equal(reads.length,1);
  await store.dispatch(records.initiate(arg('/crm/leads?limit=20&status=new&cursor=2'))).unwrap();
  const invoice = arg('/operations/invoices');
  const billing = store.dispatch(restricted.initiate(invoice));
  await billing.unwrap();
  assert.equal(reads.length,3);
  await assert.rejects(api('POST','/operations/payments',{}), /Duplicate/);
  assert.equal(reads.length,3);
  rejectWrite = false;
  await api('POST','/operations/payments',{});
  await Promise.all(store.dispatch(queries.util.getRunningQueriesThunk()));
  assert.equal(reads.length,4);
  assert.match(reads[3]!, /invoices$/);
  billing.unsubscribe();
  await delay(30);
  // Restricted records stay cached briefly after leaving a page; clearPrivateData below must still remove them.
  assert.equal(restricted.select(invoice)(store.getState()).isUninitialized,false);
  const pending = store.dispatch(records.initiate(arg('/crm/leads/slow')));
  clearPrivateData(store);
  await pending;
  assert.equal(records.select(leads)(store.getState()).data,undefined);
  assert.deepEqual(store.getState().queries.queries,{});
  user.uid = 'b';
  await assert.rejects(store.dispatch(records.initiate(leads)).unwrap(), {message:'Session changed.'});
  await store.dispatch(records.initiate(arg(leads.path))).unwrap();
  assert.equal(records.select(leads)(store.getState()).data,undefined);
});
