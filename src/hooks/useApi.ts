'use client';
import { skipToken } from '@reduxjs/toolkit/query';
import { useCallback } from 'react';
import { canonicalPath, policy } from '@/store/cachePolicy';
import { queries } from '@/store/queries';
import { useAppDispatch, useAppSelector } from '@/store/store';

// Use currentData so a changed employee, record, filter or page never shows the previous result.
export function useApi<T>(path: string | null) {
  const uid = useAppSelector(s => s.account.session?.user.uid);
  const dispatch = useAppDispatch();
  const key = path && uid ? canonicalPath(path) : null;
  const { sensitive, ...options } = policy(key ?? '');
  const arg = key && uid ? { uid, path: key } : skipToken;
  const records = queries.useRecordsQuery(sensitive ? skipToken : arg, options);
  const restricted = queries.useRestrictedQuery(sensitive ? arg : skipToken, options);
  const { currentData, isFetching, error, refetch, isUninitialized } = sensitive ? restricted : records;
  const reload = useCallback(() => {
    if (key && !isUninitialized) void refetch();
  }, [key, isUninitialized, refetch]);
  const setData = useCallback((data: T) => {
    if (!key || !uid) return;
    dispatch(queries.util.updateQueryData(sensitive ? 'restricted' : 'records', { uid, path: key },
      old => ({ ...old, data })));
  }, [dispatch, key, uid, sensitive]);

  const result = key && !error ? currentData : undefined;
  return {
    data: result?.data as T | undefined, meta: result?.meta,
    error: error ? error.message ?? 'Could not load this information.' : undefined,
    loading: !!key && !result && !error, busy: isFetching, reload, setData,
  };
}
