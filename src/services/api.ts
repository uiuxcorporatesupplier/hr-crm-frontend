import { resourceOf } from '@/store/cachePolicy';
import { firebaseAuth, logout } from './firebase';

const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
export const WRITE_EVENT = 'company:write';

export interface FieldError { field: string; message: string }
export class ApiRequestError extends Error {
  constructor(readonly status: number, readonly code: string, message: string, readonly fields: FieldError[] = []) { super(message); }
}
export interface Meta { total: number; limit: number; nextCursor: string | null }
export interface ApiResult<T> { data: T; meta?: Meta }
type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

// XHR exposes upload progress. Keep token refresh, cancellation and errors in the same request flow.
function sendFile(url: string, form: FormData, token: string, signal: AbortSignal, progress: (percent:number)=>void) {
  return new Promise<Response>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const abort = () => { xhr.abort(); reject(signal.reason); };
    if (signal.aborted) return abort();
    signal.addEventListener('abort', abort, { once: true });
    xhr.onloadend = () => signal.removeEventListener('abort', abort);
    xhr.open('POST', url);
    xhr.setRequestHeader('Authorization', 'Bearer ' + token);
    xhr.upload.onprogress = e => { if (e.lengthComputable) progress(Math.round(100 * e.loaded / e.total)); };
    xhr.upload.onload = () => progress(100);
    xhr.onload = () => resolve(new Response(xhr.responseText || null, { status: xhr.status }));
    xhr.onerror = () => reject(new Error('Upload failed.'));
    xhr.send(form);
  });
}

async function request(method: Method, path: string, body?: unknown, signal?: AbortSignal, progress?: (percent:number)=>void): Promise<Response> {
  const user = firebaseAuth().currentUser;
  if (!user) throw new ApiRequestError(401, 'UNAUTHORIZED', 'Please sign in to continue.');
  const branding = (method === 'PATCH' && path === '/settings') || (method === 'PUT' && path === '/settings/logo');
  const timeout = AbortSignal.timeout(path.startsWith('/hrms/attendance/import/') ? 90000 : path.includes('/documents') ? 120000 : 30000);
  const active = signal ? AbortSignal.any([signal, timeout]) : timeout;
  const attempt = async (refresh: boolean) => progress && body instanceof FormData
    ? sendFile(BASE + path, body, await user.getIdToken(refresh), active, progress)
    : fetch(branding ? '/api/branding' : `${BASE}${path}`, {
    method, signal: active,
    cache: 'no-store',
    headers: { ...(body === undefined || (typeof FormData !== 'undefined' && body instanceof FormData) ? {} : { 'content-type': 'application/json' }), authorization: `Bearer ${await user.getIdToken(refresh)}` },
    body: body === undefined ? undefined : typeof FormData !== 'undefined' && body instanceof FormData ? body : JSON.stringify(body),
  });
  let res: Response;
  try {
    res = await attempt(false);
    if (res.status === 401 && firebaseAuth().currentUser === user) res = await attempt(true);
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error;
    if (firebaseAuth().currentUser === user && String((error as { code?: string }).code).startsWith('auth/user-')) await logout();
    throw new ApiRequestError(0, 'NETWORK', 'Could not reach the server. Check your connection and try again.');
  }
  if (firebaseAuth().currentUser !== user) throw new ApiRequestError(401, 'SESSION_CHANGED', 'Session changed.');
  if (res.ok) {
    const preview = path === '/hrms/attendance/import/preview' || path === '/hrms/attendance/import/validate';
    if (method !== 'GET' && !preview && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(WRITE_EVENT, { detail: resourceOf(path) }));
    }
    return res;
  }
  const json = await res.json().catch(() => null) as { error?: { code: string; message: string; details?: FieldError[] } } | null;
  const code = json?.error?.code ?? 'ERROR';
  if (firebaseAuth().currentUser === user && (res.status === 401 || code === 'ACCOUNT_DISABLED' || code === 'NO_ACCOUNT')) await logout();
  throw new ApiRequestError(res.status, code, json?.error?.message ?? 'The request failed. Please try again.', json?.error?.details ?? []);
}

export async function api<T>(method: Method, path: string, body?: unknown, signal?: AbortSignal): Promise<ApiResult<T>> {
  return await (await request(method, path, body, signal)).json() as ApiResult<T>;
}

export async function upload<T>(path: string, form: FormData, signal?: AbortSignal, progress?: (percent:number)=>void): Promise<ApiResult<T>> {
  return await (await request('POST', path, form, signal, progress)).json() as ApiResult<T>;
}

export const get = async <T,>(path: string, signal?: AbortSignal) => (await api<T>('GET', path, undefined, signal)).data;

export async function getBranding(signal: AbortSignal) {
  const response = await fetch('/api/branding', { signal });
  if (!response.ok) throw new Error('Could not load the company name and logo.');
  return ((await response.json()) as ApiResult<{ companyName: string; logo: string | null }>).data;
}

/** Fetches with the auth header, then saves the file under the name the server chose. */
export async function download(path: string): Promise<void> {
  const res = await request('GET', path);
  const disposition = res.headers.get('content-disposition') ?? '';
  const encoded = /filename\*=UTF-8''([^;]+)/.exec(disposition)?.[1];
  const name = encoded ? decodeURIComponent(encoded) : /filename="([^"]+)"/.exec(disposition)?.[1] ?? 'export';
  const url = URL.createObjectURL(await res.blob());
  const link = document.createElement('a');
  link.href = url; link.download = name;
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong.');
