// The browser's calls to the server (Plan 3 note, sections 4 and 7; Plan 4 spec 4.7 and 4.9).
// Every call sends the session cookie (credentials: 'same-origin'; the token itself never reaches
// JavaScript), gives up after timeoutMs and never throws: it resolves { status, body } for any
// HTTP answer (body null when it is not JSON, as under `pnpm dev`, where Vite answers the API
// paths itself, or for a 204), or { status: 0, body: null } when the network fails or the time
// runs out. Writing calls always send a JSON body, {} when there is nothing to say (the server
// refuses any other type, spec 4.2). The game, the team page and the admin page share it.
export function createApi({ timeoutMs, fetchFn = (...args) => globalThis.fetch(...args), setTimer = setTimeout, clearTimer = clearTimeout }) {
  // keepalive (Plan 4c): the browser finishes the request after the page goes, so a finish sent
  // from pagehide during a bonus dive still arrives; the body stays far under the 64 KB limit.
  async function call(method, path, body, { keepalive = false } = {}) {
    const controller = new AbortController();
    const timer = setTimer(() => controller.abort(), timeoutMs);
    const writes = method !== 'GET';
    try {
      const response = await fetchFn(path, {
        method,
        headers: writes ? { 'Content-Type': 'application/json' } : {},
        body: writes ? JSON.stringify(body ?? {}) : undefined,
        credentials: 'same-origin',
        cache: 'no-store',
        keepalive,
        signal: controller.signal,
      });
      let data = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }
      return { status: response.status, body: data };
    } catch {
      return { status: 0, body: null };
    } finally {
      clearTimer(timer);
    }
  }

  const query = (q) => (q ? `?q=${encodeURIComponent(q)}` : '');

  return {
    call,
    // Accounts (spec 4.2).
    register: ({ email, password, name }) => call('POST', '/api/auth/register', { email, password, name }),
    login: ({ email, password }) => call('POST', '/api/auth/login', { email, password }),
    logout: () => call('POST', '/api/auth/logout', {}),
    me: () => call('GET', '/api/auth/me'),
    // Teams (spec 4.3).
    teams: () => call('GET', '/api/teams/list'),
    join: (teamId) => call('POST', '/api/teams/join', { teamId }),
    createTeam: ({ name, icon, color }) => call('POST', '/api/teams/create', { name, icon, color }),
    invite: (code) => call('GET', `/api/teams/invite?code=${encodeURIComponent(code)}`),
    joinByCode: (code) => call('POST', '/api/teams/join', { code }),
    leaveTeam: () => call('POST', '/api/team/leave', {}),
    teamMembers: () => call('GET', '/api/team/members'),
    // The dive console's comms (Plan 4f): rank is the one shown last, so the server can report a
    // rank gained since; null the first time.
    teamComms: (rank = null) => call('GET', rank ? `/api/team/comms?rank=${encodeURIComponent(rank)}` : '/api/team/comms'),
    removeMember: (playerId) => call('POST', '/api/team/remove', { playerId }),
    makeCaptain: (playerId) => call('POST', '/api/team/captain', { playerId }),
    setNickname: (nickname) => call('POST', '/api/team/nickname', { nickname }),
    // A dive (Plans 3 and 4): the run comes from the session cookie, so the body is always {}.
    startRun: () => call('POST', '/api/runs', {}),
    sendEvent: (runId, event) => call('POST', `/api/runs/${encodeURIComponent(runId)}/events`, event, { keepalive: true }),
    // The boards; "you" on the players board comes from the session.
    leaderboard: (view) => call('GET', `/api/leaderboard?view=${encodeURIComponent(view)}`),
    // The thank-you board (spec 2026-12-14): before is the id of the oldest note already shown.
    thanks: (before = null) => call('GET', before ? `/api/thanks?before=${encodeURIComponent(before)}` : '/api/thanks'),
    sendThanks: (body) => call('POST', '/api/thanks', { body }),
    // The admin page (spec 4.6): resource is teams, players, questions or settings.
    adminList: (resource, q = '') => call('GET', `/api/admin/${encodeURIComponent(resource)}${query(q)}`),
    adminCreate: (resource, body) => call('POST', `/api/admin/${encodeURIComponent(resource)}`, body),
    adminUpdate: (resource, body) => call('PATCH', `/api/admin/${encodeURIComponent(resource)}`, body),
    adminDelete: (resource, body) => call('DELETE', `/api/admin/${encodeURIComponent(resource)}`, body),
  };
}
