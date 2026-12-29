// Resource names, never record IDs or request bodies, are sent between tabs.
export function resourceOf(path: string): string {
  const [, root, feature, lookup] = path.split('?')[0]!.split('/');
  if (root === 'operations' && feature === 'options') return lookup === 'salespeople' ? 'users' : lookup!;
  if (root === 'crm' && feature === 'activities' && lookup === 'assignees') return 'users';
  if (root === 'settings') return feature === 'overview' ? 'overview' : 'settings';
  if (feature === 'dashboard' || feature === 'reports') return `${root}-${feature}`;
  return ['operations', 'crm', 'hrms'].includes(root!) ? feature! : root!;
}

const changes: Record<string, string[]> = {
  employees: ['attendance', 'tasks', 'leaves', 'payroll', 'users', 'overview', 'notifications'],
  attendance: [], leaves: ['attendance', 'notifications'], holidays: ['attendance', 'leaves'],
  payroll: ['notifications'], tasks: ['notifications', 'overview'],
  leads: ['customers', 'contacts', 'deals', 'activities', 'notifications'],
  customers: ['contacts', 'deals', 'activities', 'quotations', 'invoices', 'payments', 'contracts', 'projects', 'tickets', 'notifications'],
  contacts: ['customers'], deals: ['targets', 'notifications'], activities: ['notifications'],
  quotations: ['invoices'], invoices: ['reminders'], payments: ['invoices', 'reminders'],
  projects: [], contracts: ['reminders'], tickets: ['reminders'], targets: [], products: [],
  jobs: ['candidates'], candidates: [], reviews: ['notifications'], assets: ['notifications'],
  lifecycle: ['employees', 'attendance', 'hrms-dashboard', 'hr-report', 'overview', 'users', 'notifications'],
  expenses: ['notifications'], announcements: ['reminders'],
  users: ['leads', 'customers', 'contacts', 'deals', 'activities', 'targets', 'crm-dashboard', 'crm-reports'],
  notifications: [], settings: [],
};

export const isResource = (input: unknown): input is string =>
  typeof input === 'string' && Object.hasOwn(changes, input);

export function affectedResources(resource: string) {
  const result = new Set([resource, ...(changes[resource] ?? [])]);
  if (resource !== 'notifications') result.add('audit-logs');
  if (['employees', 'attendance', 'leaves', 'holidays', 'payroll', 'tasks'].includes(resource)) {
    result.add('hrms-dashboard');
    result.add('hr-report');
  }
  if (['leads', 'customers', 'deals', 'activities'].includes(resource)) {
    result.add('crm-dashboard');
    result.add('crm-reports');
    result.add('overview');
    result.add('targets');
  }
  return [...result];
}

export function canonicalPath(path: string) {
  const at = path.indexOf('?');
  if (at === -1) return path;
  const params = new URLSearchParams(path.slice(at + 1));
  params.sort();
  return `${path.slice(0, at)}?${params.toString()}`;
}

// Reads of sensitive records revalidate when reopened. Live widgets poll only while visible.
export function policy(path: string) {
  const resource = resourceOf(path);
  const sensitive = /^(payroll|users|expenses|reviews|payments|invoices|quotations|audit-logs|hr-report|hrms-dashboard)$/.test(resource)
    || path.includes('/salary') || path.includes('/documents') || /^\/hrms\/employees\/(?!options)/.test(path);
  const live = ['notifications', 'reminders', 'hrms-dashboard', 'crm-dashboard', 'overview'].includes(resource)
    || path === '/hrms/attendance/today';
  return {
    sensitive,
    // Serve cached data immediately and revalidate only after this TTL.
    // This applies consistently to HRMS and CRM reads.
    refetchOnMountOrArgChange: sensitive ? 30 : resource === 'catalog' ? 300 : live ? 30 : 60,
    pollingInterval: live ? 120_000 : 0,
    skipPollingIfUnfocused: true,
  };
}
