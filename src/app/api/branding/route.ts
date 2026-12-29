import { createHash } from 'node:crypto';
import { revalidateTag } from 'next/cache';

const tag = 'public-company-branding';
const maxBytes = 512 * 1024;

function upstream(path: string) {
  const base = process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
  return new URL(`${base.replace(/\/$/, '')}${path}`);
}

function failure(status: number, message: string) {
  return Response.json({ success: false, error: { code: 'BRANDING', message } },
    { status, headers: { 'Cache-Control': 'no-store' } });
}

// Only public branding is shared. Never forward cookies or a bearer token on this read.
export async function GET(request: Request) {
  try {
    const response = await fetch(upstream('/settings/public'), {
      cache: 'force-cache', next: { revalidate: 300, tags: [tag] },
      headers: { 'x-company-project': process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? 'local' },
      redirect: 'error', signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return failure(502, 'Company branding is temporarily unavailable.');
    const result = await response.json().catch(() => null);
    const data = result?.data;
    if (result?.success !== true || typeof data?.companyName !== 'string' ||
      !(data.logo === null || typeof data.logo === 'string')) {
      revalidateTag(tag, { expire: 0 });
      return failure(502, 'Invalid company branding.');
    }
    const body = JSON.stringify({ success: true, data: { companyName: data.companyName, logo: data.logo } });
    const etag = `"${createHash('sha256').update(body).digest('base64url')}"`;
    const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=0, must-revalidate', ETag: etag };
    if (request.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers });
    return new Response(body, { headers });
  } catch {
    return failure(502, 'Company branding is temporarily unavailable.');
  }
}

// Fastify verifies the ID token and company.manage, validates fields, writes and audits the change.
async function write(request: Request, path: '/settings' | '/settings/logo') {
  const authorization = request.headers.get('authorization');
  if (!authorization?.startsWith('Bearer ')) return failure(401, 'Please sign in to continue.');
  if (request.headers.get('content-type')?.split(';')[0]?.trim() !== 'application/json')
    return failure(415, 'A JSON request body is required.');
  const size = Number(request.headers.get('content-length'));
  if (size > maxBytes) return failure(413, 'Request too large.');
  try {
    const reader = request.body?.getReader();
    if (!reader) return failure(400, 'Missing request body.');
    const chunks: Uint8Array[] = [];
    let length = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxBytes) {
        await reader.cancel();
        return failure(413, 'Request too large.');
      }
      chunks.push(value);
    }
    const response = await fetch(upstream(path), {
      method: request.method, body: Buffer.concat(chunks), cache: 'no-store', redirect: 'error',
      headers: { authorization, 'content-type': 'application/json' }, signal: AbortSignal.timeout(20000),
    });
    if (response.ok) revalidateTag(tag, { expire: 0 });
    return new Response(response.body, {
      status: response.status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' },
    });
  } catch { return failure(502, 'Could not confirm the company update. Refresh before retrying.'); }
}

export const PATCH = (request: Request) => write(request, '/settings');
export const PUT = (request: Request) => write(request, '/settings/logo');
