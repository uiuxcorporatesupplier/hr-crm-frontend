import { createApi, type BaseQueryFn } from '@reduxjs/toolkit/query/react';
import { api, ApiRequestError, messageOf, type ApiResult } from '@/services/api';
import { firebaseAuth } from '@/services/firebase';
import { affectedResources, resourceOf } from './cachePolicy';

export interface ReadRequest { uid: string; path: string }
interface Failure { status: number; message: string }

const read: BaseQueryFn<ReadRequest, ApiResult<unknown>, Failure> = async ({ uid, path }, { signal }) => {
  try {
    if (firebaseAuth().currentUser?.uid !== uid) throw new Error('Session changed.');
    const data = await api<unknown>('GET', path, undefined, signal);
    if (firebaseAuth().currentUser?.uid !== uid) throw new Error('Session changed.');
    return { data };
  } catch (error) {
    return { error: { status: error instanceof ApiRequestError ? error.status : 0, message: messageOf(error) } };
  }
};

const tag = (id: string) => ({ type: 'Resource' as const, id });
const shared = {
  query: (arg: ReadRequest) => arg,
  providesTags: (_data: unknown, _error: unknown, arg: ReadRequest) => [tag(resourceOf(arg.path))],
};

export const queries = createApi({
  reducerPath: 'queries',
  baseQuery: read,
  tagTypes: ['Resource'],
  refetchOnReconnect: true,
  refetchOnFocus: true,
  invalidationBehavior: 'delayed',
  endpoints: build => ({
    records: build.query<ApiResult<unknown>, ReadRequest>({ ...shared, keepUnusedDataFor: 60 }),
    restricted: build.query<ApiResult<unknown>, ReadRequest>({ ...shared, keepUnusedDataFor: 0 }),
  }),
});

export const invalidateResource = (resource: string) => queries.util.invalidateTags(
  resource === 'settings' ? ['Resource'] : affectedResources(resource).map(tag),
);
