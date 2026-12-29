import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { ModuleName } from '@/types';

export interface Preferences {
  module: ModuleName | null;
  collapsed: boolean;
  dealBoard: boolean;
  sorts: Record<string, string>;
}

const defaults: Preferences = { module: null, collapsed: false, dealBoard: false, sorts: {} };
const key = (project: string, uid: string) => `company:v1:${project}:${uid}`;

// Persist an allowlist. Query bodies, identifiers from filters and search text stay in memory.
const sortable: Record<string, string[]> = {
  '/hrms/employees': ['fullName', 'joiningDate'], '/hrms/leaves': ['startDate'], '/hrms/tasks': ['dueDate'],
  '/crm/leads': ['createdAt', 'estimatedValue'], '/crm/deals': ['value'], '/crm/customers': ['name'],
  '/crm/activities': ['dueAt'], '/crm/contacts': ['fullName'], '/users': ['displayName'],
};
function validSort(path: string, value: unknown): value is string {
  if (typeof value !== 'string' || !/^[a-zA-Z]+:(asc|desc)$/.test(value)) return false;
  if (/^\/operations\/[a-z-]+$/.test(path)) return value.startsWith('title:');
  return Object.hasOwn(sortable, path) && sortable[path]!.includes(value.split(':')[0]!);
}

function sanitize(input: Partial<Preferences>): Preferences {
  return {
    module: input.module === 'hrms' || input.module === 'crm' ? input.module : null,
    collapsed: input.collapsed === true,
    dealBoard: input.dealBoard === true,
    sorts: Object.fromEntries(Object.entries(input.sorts ?? {}).filter(([k, v]) => validSort(k, v))),
  };
}

export function readPreferences(storage: Pick<Storage, 'getItem'>, project: string, uid: string): Preferences {
  try {
    const raw = storage.getItem(key(project, uid));
    if (raw) return sanitize(JSON.parse(raw));
    return sanitize({
      module: storage.getItem(`last-module:${uid}`) as ModuleName | null,
      collapsed: storage.getItem('sidebar') === 'collapsed',
    });
  } catch { return defaults; }
}

export function savePreferences(storage: Pick<Storage, 'setItem'>, project: string, uid: string, value: Preferences) {
  storage.setItem(key(project, uid), JSON.stringify(sanitize(value)));
}

export const preferences = createSlice({
  name: 'preferences',
  initialState: defaults,
  reducers: {
    restore: (_state, { payload }: PayloadAction<Preferences>) => payload,
    reset: () => defaults,
    moduleSelected(state, { payload }: PayloadAction<ModuleName>) { state.module = payload; },
    toggleSidebar(state) { state.collapsed = !state.collapsed; },
    toggleBoard(state) { state.dealBoard = !state.dealBoard; },
    listSorted(state, { payload }: PayloadAction<{ path: string; value: string }>) {
      if (validSort(payload.path, payload.value)) state.sorts[payload.path] = payload.value;
    },
  },
});
