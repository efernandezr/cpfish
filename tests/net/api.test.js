import { describe, it, expect, vi } from 'vitest';
import { createApi } from '../../src/net/api.js';

const answer = (status, body) => ({ status, json: async () => (body === undefined ? Promise.reject(new SyntaxError('not json')) : body) });
const recorded = (fetchFn) => fetchFn.mock.calls.map(([path, init]) => [path, init.method, init.body === undefined ? undefined : JSON.parse(init.body)]);

describe('createApi', () => {
  it('posts JSON with the session cookie, never cached', async () => {
    const fetchFn = vi.fn(async () => answer(201, { runId: 'r1' }));
    const api = createApi({ timeoutMs: 8000, fetchFn });
    expect(await api.startRun()).toEqual({ status: 201, body: { runId: 'r1' } });
    const [path, init] = fetchFn.mock.calls[0];
    expect(path).toBe('/api/runs');
    expect(init).toMatchObject({ method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', cache: 'no-store', body: '{}' });
    await api.sendEvent('run 1', { type: 'ping' });
    expect(fetchFn.mock.calls[1][0]).toBe('/api/runs/run%201/events');
    // Plan 4c: events survive the page going (a finish from pagehide); other calls do not ask for it.
    expect(fetchFn.mock.calls[1][1].keepalive).toBe(true);
    expect(init.keepalive).toBe(false);
  });

  it('sends GETs without a body or a content type, with the cookie', async () => {
    const fetchFn = vi.fn(async () => answer(200, { rows: [] }));
    const api = createApi({ timeoutMs: 8000, fetchFn });
    await api.leaderboard('players');
    await api.me();
    const [, init] = fetchFn.mock.calls[0];
    expect(init).toMatchObject({ method: 'GET', headers: {}, body: undefined, credentials: 'same-origin' });
    expect(recorded(fetchFn)).toEqual([
      ['/api/leaderboard?view=players', 'GET', undefined],
      ['/api/auth/me', 'GET', undefined],
    ]);
  });

  it('reads and writes the thank-you notes', async () => {
    const fetchFn = vi.fn(async () => answer(200, {}));
    const api = createApi({ timeoutMs: 8000, fetchFn });
    await api.thanks();
    await api.thanks(42);
    await api.sendThanks('Thanks, team');
    expect(recorded(fetchFn)).toEqual([
      ['/api/thanks', 'GET', undefined],
      ['/api/thanks?before=42', 'GET', undefined],
      ['/api/thanks', 'POST', { body: 'Thanks, team' }],
    ]);
  });

  it('has a call for every account and team route of the spec', async () => {
    const fetchFn = vi.fn(async () => answer(200, {}));
    const api = createApi({ timeoutMs: 8000, fetchFn });
    await api.register({ email: 'e', password: 'p', name: 'n', extra: 'dropped' });
    await api.login({ email: 'e', password: 'p' });
    await api.logout();
    await api.teams();
    await api.join('t1');
    await api.createTeam({ name: 'N', icon: 'wave', color: '#fff', extra: 1 });
    await api.invite('abc 1');
    await api.joinByCode('ABCDEF');
    await api.leaveTeam();
    await api.teamMembers();
    await api.teamComms(4);
    await api.teamComms();
    await api.removeMember('p1');
    await api.makeCaptain('p2');
    await api.setNickname('Los Gauchos');
    expect(recorded(fetchFn)).toEqual([
      ['/api/auth/register', 'POST', { email: 'e', password: 'p', name: 'n' }],
      ['/api/auth/login', 'POST', { email: 'e', password: 'p' }],
      ['/api/auth/logout', 'POST', {}],
      ['/api/teams/list', 'GET', undefined],
      ['/api/teams/join', 'POST', { teamId: 't1' }],
      ['/api/teams/create', 'POST', { name: 'N', icon: 'wave', color: '#fff' }],
      ['/api/teams/invite?code=abc%201', 'GET', undefined],
      ['/api/teams/join', 'POST', { code: 'ABCDEF' }],
      ['/api/team/leave', 'POST', {}],
      ['/api/team/members', 'GET', undefined],
      ['/api/team/comms?rank=4', 'GET', undefined],
      ['/api/team/comms', 'GET', undefined],
      ['/api/team/remove', 'POST', { playerId: 'p1' }],
      ['/api/team/captain', 'POST', { playerId: 'p2' }],
      ['/api/team/nickname', 'POST', { nickname: 'Los Gauchos' }],
    ]);
  });

  it('has the admin page calls, with the search in the query', async () => {
    const fetchFn = vi.fn(async () => answer(200, {}));
    const api = createApi({ timeoutMs: 8000, fetchFn });
    await api.adminList('players', 'ana silva');
    await api.adminList('teams');
    await api.adminCreate('questions', { body: 'Hi' });
    await api.adminUpdate('settings', { maxTeamMembers: 12 });
    await api.adminDelete('teams', { id: 't1' });
    expect(recorded(fetchFn)).toEqual([
      ['/api/admin/players?q=ana%20silva', 'GET', undefined],
      ['/api/admin/teams', 'GET', undefined],
      ['/api/admin/questions', 'POST', { body: 'Hi' }],
      ['/api/admin/settings', 'PATCH', { maxTeamMembers: 12 }],
      ['/api/admin/teams', 'DELETE', { id: 't1' }],
    ]);
  });

  it('reads a body that is not JSON as null, a 204 included', async () => {
    const api = createApi({ timeoutMs: 8000, fetchFn: async () => answer(404) });
    expect(await api.startRun()).toEqual({ status: 404, body: null });
    const empty = createApi({ timeoutMs: 8000, fetchFn: async () => answer(204) });
    expect(await empty.logout()).toEqual({ status: 204, body: null });
  });

  it('answers status 0 when the network fails', async () => {
    const api = createApi({ timeoutMs: 8000, fetchFn: async () => Promise.reject(new TypeError('Failed to fetch')) });
    expect(await api.sendEvent('r', { type: 'ping' })).toEqual({ status: 0, body: null });
  });

  it('gives up when the time runs out, and clears its timer otherwise', async () => {
    let fire;
    const setTimer = vi.fn((callback) => {
      fire = callback;
      return 7;
    });
    const clearTimer = vi.fn();
    const fetchFn = (path, { signal }) =>
      new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
      });
    const api = createApi({ timeoutMs: 8000, fetchFn, setTimer, clearTimer });
    const pending = api.me();
    expect(setTimer).toHaveBeenCalledWith(expect.any(Function), 8000);
    fire();
    expect(await pending).toEqual({ status: 0, body: null });
    expect(clearTimer).toHaveBeenCalledWith(7);
  });
});
