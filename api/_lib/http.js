// Shared by the functions (Plans 3 and 4): JSON answers that are never cached, the body read with a
// size limit, errors as { error: code }, and the organizer key check. Server only (node:crypto).
import { createHash, timingSafeEqual } from 'node:crypto';

export const NO_STORE = { 'Cache-Control': 'no-store' };

// Thrown by a handler for an answer the contract names: 400 { error: 'name' }, 404 { error: 'run' }, ...
export class HttpError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

// headers: more headers for this answer (a Set-Cookie at login).
export function json(body, status = 200, headers = {}) {
  return Response.json(body, { status, headers: { ...NO_STORE, ...headers } });
}

// The request body as a JSON object: 415 { error: 'content-type' } unless it is sent as
// application/json (a cross-site form cannot send that type, Plan 4 spec 4.2: with the SameSite
// cookie, the CSRF guard), 413 { error: 'size' } above maxBytes, 400 { error: 'body' } when it is
// not a JSON object. Every writing call reads its body through here, an empty one as {}.
export async function readJson(request, maxBytes) {
  if (!/^application\/json\s*(;|$)/i.test(request.headers.get('content-type') ?? '')) throw new HttpError(415, 'content-type');
  if (Number(request.headers.get('content-length')) > maxBytes) throw new HttpError(413, 'size');
  const text = await request.text();
  if (Buffer.byteLength(text, 'utf8') > maxBytes) throw new HttpError(413, 'size');
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    throw new HttpError(400, 'body');
  }
  if (body === null || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'body');
  return body;
}

// An answer without a body (204), never cached.
export function noContent(headers = {}) {
  return new Response(null, { status: 204, headers: { ...NO_STORE, ...headers } });
}

// The last path segment after base for a function that serves several actions from one file
// (Plan 4: /api/auth/<action>, /api/admin/<resource>, ...), or null. A malformed percent escape
// is no action either.
export function actionFrom(url, base) {
  const { pathname } = new URL(url);
  if (!pathname.startsWith(`${base}/`)) return null;
  const rest = pathname.slice(base.length + 1).replace(/\/$/, '');
  if (!rest || rest.includes('/')) return null;
  try {
    return decodeURIComponent(rest);
  } catch {
    return null;
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value) {
  return typeof value === 'string' && UUID.test(value);
}

// Wraps a handler: an HttpError becomes its { error } answer; anything else is logged with the path
// and becomes 500 { error: 'server' }, so no detail (a connection string, a query) leaves the server.
export function handle(handler, log = console.error) {
  return async (request) => {
    try {
      return await handler(request);
    } catch (error) {
      if (error instanceof HttpError) return json({ error: error.code }, error.status);
      log(`${new URL(request.url).pathname} failed:`, error.message);
      return json({ error: 'server' }, 500);
    }
  };
}

// The organizer key: `Authorization: Bearer <key>` against ADMIN_KEY, compared in constant time.
// Always false while ADMIN_KEY is unset.
export function hasAdminKey(header, adminKey) {
  if (!adminKey || typeof header !== 'string' || !header.startsWith('Bearer ')) return false;
  const digest = (text) => createHash('sha256').update(text).digest();
  return timingSafeEqual(digest(header.slice('Bearer '.length)), digest(adminKey));
}
