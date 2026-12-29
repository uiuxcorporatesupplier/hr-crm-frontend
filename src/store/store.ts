import { configureStore, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';
import { preferences } from './preferences';
import { queries } from './queries';
import type { Session } from '@/types';

interface SessionState {
  status: 'loading' | 'signed-out' | 'ready' | 'error';
  session: Session | null;
  message: string | null;
}

const initialState: SessionState = { status: 'loading', session: null, message: null };
const account = createSlice({
  name: 'account',
  initialState,
  reducers: {
    loading: () => initialState,
    signedOut: (state) => ({ ...initialState, status: 'signed-out' as const, message: state.message }),
    ready: (_, { payload }: PayloadAction<Session>): SessionState =>
      ({ status: 'ready', session: payload, message: null }),
    failed: (_, { payload }: PayloadAction<string>): SessionState =>
      ({ status: 'error', session: null, message: payload }),
    clearMessage(state) { state.message = null; },
  },
});

export const sessionActions = account.actions;

// A store belongs to a single provider tree, including during server rendering.
export const makeStore = () => configureStore({
  reducer: { account: account.reducer, preferences: preferences.reducer, [queries.reducerPath]: queries.reducer },
  middleware: defaults => defaults().concat(queries.middleware),
  devTools: false,
});

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;
export const useAppDispatch = useDispatch.withTypes<AppStore['dispatch']>();
export const useAppSelector = useSelector.withTypes<RootState>();

export function clearPrivateData(store: AppStore) {
  for (const request of store.dispatch(queries.util.getRunningQueriesThunk())) request.abort();
  store.dispatch(queries.util.resetApiState());
}

export function accessScope(session: Session | null) {
  if (!session) return null;
  const { uid, employeeId, roles, permissions } = session.user;
  return JSON.stringify([uid, employeeId, [...roles].sort(), [...permissions].sort()]);
}
