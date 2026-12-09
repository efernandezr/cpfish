import { describe, it, expect } from 'vitest';
import { json, readJson, isUuid, handle, hasAdminKey, HttpError, noContent, actionFrom } from '../../api/_lib/http.js';

const post = (body, headers = { 'Content-Type': 'application/json' }) => new Request('http://localhost/api/runs', { method: 'POST', body, headers });

describe('http helpers', () => {
  it('answers JSON that is never cached', async () => {
    const response = json({ ok: true }, 201);
    expect(response.status).toBe(201);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('content-type')).toMatch(/application\/json/);
    expect(await response.json()).toEqual({ ok: true });
  });

  it('reads a JSON object body', async () => {
    expect(await readJson(post('{"type":"ping"}'), 2048)).toEqual({ type: 'ping' });
  });

  it('refuses a body that is not a JSON object, or too large', async () => {
    for (const body of ['not json', '[1,2]', 'null', '"text"', '']) {
      await expect(readJson(post(body), 2048)).rejects.toMatchObject({ status: 400, code: 'body' });
    }
    await expect(readJson(post(JSON.stringify({ name: 'x'.repeat(3000) })), 2048)).rejects.toMatchObject({ status: 413, code: 'size' });
  });

  it('refuses a body not sent as application/json, the guard against cross-site forms', async () => {
    for (const type of [null, 'text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data; boundary=x', 'application/jsonp']) {
      await expect(readJson(post('{}', type ? { 'Content-Type': type } : {}), 2048)).rejects.toMatchObject({ status: 415, code: 'content-type' });
    }
    expect(await readJson(post('{}', { 'Content-Type': 'application/json; charset=utf-8' }), 2048)).toEqual({});
  });

  it('adds headers to a JSON answer, keeping no-store', () => {
    const response = json({ ok: true }, 200, { 'Set-Cookie': 'a=1' });
    expect(response.headers.get('set-cookie')).toBe('a=1');
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('answers 204 without a body, never cached', async () => {
    const response = noContent({ 'Set-Cookie': 'a=; Max-Age=0' });
    expect(response.status).toBe(204);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('set-cookie')).toBe('a=; Max-Age=0');
    expect(await response.text()).toBe('');
  });

  it('reads the action from the last path segment', () => {
    expect(actionFrom('http://localhost:3000/api/auth/login', '/api/auth')).toBe('login');
    expect(actionFrom('http://localhost:3000/api/auth/me/?x=1', '/api/auth')).toBe('me');
    expect(actionFrom('http://localhost:3000/api/auth', '/api/auth')).toBeNull();
    expect(actionFrom('http://localhost:3000/api/auth/a/b', '/api/auth')).toBeNull();
    expect(actionFrom('http://localhost:3000/api/authx/login', '/api/auth')).toBeNull();
    expect(actionFrom('http://localhost:3000/api/auth/%E0%A4%A', '/api/auth')).toBeNull();
  });

  it('knows a uuid', () => {
    expect(isUuid('7b0c8d2e-3f4a-4b5c-8d6e-7f8091a2b3c4')).toBe(true);
    expect(isUuid('7b0c8d2e')).toBe(false);
    expect(isUuid(undefined)).toBe(false);
  });

  it('turns an HttpError into its answer and any other error into a bare 500', async () => {
    const logged = [];
    const log = (...parts) => logged.push(parts.join(' '));
    const refused = await handle(async () => {
      throw new HttpError(404, 'run');
    }, log)(post('{}'));
    expect(refused.status).toBe(404);
    expect(await refused.json()).toEqual({ error: 'run' });
    const broken = await handle(async () => {
      throw new Error('password authentication failed for user "cpfish"');
    }, log)(post('{}'));
    expect(broken.status).toBe(500);
    expect(broken.headers.get('cache-control')).toBe('no-store');
    expect(await broken.json()).toEqual({ error: 'server' });
    expect(logged[0]).toContain('/api/runs failed');
  });

  it('checks the organizer key, and never passes while it is unset', () => {
    expect(hasAdminKey('Bearer test-key', 'test-key')).toBe(true);
    expect(hasAdminKey('Bearer wrong', 'test-key')).toBe(false);
    expect(hasAdminKey('test-key', 'test-key')).toBe(false);
    expect(hasAdminKey(null, 'test-key')).toBe(false);
    expect(hasAdminKey('Bearer ', '')).toBe(false);
    expect(hasAdminKey('Bearer undefined', undefined)).toBe(false);
  });
});
