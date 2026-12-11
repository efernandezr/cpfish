import { describe, it, expect, afterEach } from 'vitest';
import { config } from '../../shared/config.js';
import { useTestDatabase } from './helpers/db.js';
import { postJson, getAs, read } from './helpers/requests.js';
import { email, seedTeam, seedPlayer, seedRun, seedQuestion, setCaptain, setSettings, TEST_PASSWORD } from './helpers/seed.js';
import { POST, GET } from '../../api/auth/[action].js';

const db = await useTestDatabase('auth');
const call = async (action, body, cookie = null) => {
  const response = await POST(postJson(`/api/auth/${action}`, body, { cookie }));
  return { ...(await read(response.clone())), cookie: response.headers.get('set-cookie') };
};
const me = async (cookie) => read(await GET(getAs('/api/auth/me', cookie)));
// The Cookie header a browser sends back after a Set-Cookie.
const sentBack = (setCookie) => setCookie.split(';')[0];
const UUID = /^[0-9a-f-]{36}$/;
const ana = { email: email('ana.silva'), password: 'sea-turtle-42', name: 'Ana Silva' };

describe.skipIf(!db)('POST /api/auth/register', () => {
  afterEach(() => {
    delete process.env.ADMIN_EMAILS;
  });

  it('creates the account, stores a scrypt hash and sets the session cookie', async () => {
    const answer = await call('register', { ...ana, email: `  ${ana.email.toUpperCase()} `, name: '  Ana   Silva ' });
    expect(answer.status).toBe(201);
    expect(answer.cache).toBe('no-store');
    expect(answer.body).toEqual({ player: { id: expect.stringMatching(UUID), name: 'Ana Silva', email: ana.email, role: 'player', hidden: false } });
    expect(answer.cookie).toMatch(/^dh_session=[\w-]{43}; Max-Age=7776000; Path=\/; HttpOnly; Secure; SameSite=Lax$/);
    const { rows } = await db.pool.query('select password_hash from players where id = $1', [answer.body.player.id]);
    expect(rows[0].password_hash).toMatch(/^scrypt\$/);
    expect(rows[0].password_hash).not.toContain(ana.password);
    const { rows: sessions } = await db.pool.query('select token_hash from sessions');
    expect(sessions).toHaveLength(1);
    expect(answer.cookie).not.toContain(sessions[0].token_hash);
  });

  it('refuses a taken email, whatever its case', async () => {
    await call('register', ana);
    expect(await call('register', { ...ana, email: ana.email.toUpperCase(), name: 'Other Ana' })).toMatchObject({ status: 409, body: { error: 'email-taken' } });
  });

  it('refuses an email off the allowed domains, a short or long password, and a bad name', async () => {
    expect(await call('register', { ...ana, email: 'ana.silva@elsewhere.invalid' })).toMatchObject({ status: 400, body: { error: 'email' } });
    expect(await call('register', { ...ana, email: 'not an email' })).toMatchObject({ status: 400, body: { error: 'email' } });
    expect(await call('register', { ...ana, password: '1234567' })).toMatchObject({ status: 400, body: { error: 'password' } });
    expect(await call('register', { ...ana, password: 'x'.repeat(73) })).toMatchObject({ status: 400, body: { error: 'password' } });
    expect(await call('register', { ...ana, name: '   ' })).toMatchObject({ status: 400, body: { error: 'name' } });
    expect(await call('register', { ...ana, name: 'x'.repeat(41) })).toMatchObject({ status: 400, body: { error: 'name' } });
    const { rows } = await db.pool.query('select count(*)::int as players from players');
    expect(rows[0].players).toBe(0);
  });

  it('makes an account in ADMIN_EMAILS an admin', async () => {
    process.env.ADMIN_EMAILS = `${email('someone.else')}, ${ana.email.toUpperCase()}`;
    expect((await call('register', ana)).body.player.role).toBe('admin');
  });

  it('makes the config owner an admin with no ADMIN_EMAILS set, on any host', async () => {
    delete process.env.ADMIN_EMAILS;
    const owner = { ...ana, email: config.accounts.ownerEmails[0].toUpperCase(), name: 'Game Owner' };
    expect((await call('register', owner)).body.player).toMatchObject({ email: config.accounts.ownerEmails[0], role: 'admin' });
  });
});

describe.skipIf(!db)('POST /api/auth/login and logout', () => {
  afterEach(() => {
    delete process.env.ADMIN_EMAILS;
  });

  it('logs in with the right password and sets a new session cookie', async () => {
    const seeded = await seedPlayer(db.pool, { name: 'Ana Silva', session: false });
    const answer = await call('login', { email: ` ${seeded.email.toUpperCase()}`, password: TEST_PASSWORD });
    expect(answer.status).toBe(200);
    expect(answer.body.player).toEqual({ id: seeded.id, name: 'Ana Silva', email: seeded.email, role: 'player', hidden: false });
    expect(answer.cookie).toMatch(/^dh_session=[\w-]{43};/);
    expect((await me(sentBack(answer.cookie))).status).toBe(200);
  });

  it('answers 401 credentials for a wrong password or an unknown email, after the delay', async () => {
    const seeded = await seedPlayer(db.pool, { name: 'Ana Silva', session: false });
    for (const body of [{ email: seeded.email, password: 'wrong-password' }, { email: email('nobody'), password: TEST_PASSWORD }, { email: seeded.email }]) {
      const started = Date.now();
      const answer = await call('login', body);
      expect(Date.now() - started).toBeGreaterThanOrEqual(config.accounts.failDelayMs - 10);
      expect(answer).toMatchObject({ status: 401, body: { error: 'credentials' } });
      expect(answer.cookie).toBeNull();
    }
  });

  it('promotes an account to admin when ADMIN_EMAILS names it', async () => {
    const seeded = await seedPlayer(db.pool, { name: 'Org Admin', session: false });
    process.env.ADMIN_EMAILS = seeded.email;
    expect((await call('login', { email: seeded.email, password: TEST_PASSWORD })).body.player.role).toBe('admin');
    const { rows } = await db.pool.query('select role from players where id = $1', [seeded.id]);
    expect(rows[0].role).toBe('admin');
  });

  it('logs out: the session row goes and the cookie is cleared', async () => {
    const seeded = await seedPlayer(db.pool);
    const answer = await call('logout', {}, seeded.cookie);
    expect(answer).toMatchObject({ status: 204, body: null });
    expect(answer.cookie).toBe('dh_session=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax');
    expect((await me(seeded.cookie)).status).toBe(401);
    // Logging out without a session is fine too.
    expect((await call('logout', {})).status).toBe(204);
  });

  it('answers 404 for an unknown action, even one named like an object property', async () => {
    for (const action of ['signup', 'constructor', 'me']) expect(await call(action, {})).toMatchObject({ status: 404, body: { error: 'action' } });
    expect(await read(await GET(getAs('/api/auth/login', null)))).toMatchObject({ status: 404, body: { error: 'action' } });
  });
});

describe.skipIf(!db)('GET /api/auth/me', () => {
  it('answers 401 with the settings and the latest news id without a session', async () => {
    await db.pool.query("insert into news (body) values ('one'), ('two')");
    await db.pool.query("insert into news (body, published) values ('draft', false)");
    await setSettings(db.pool, { opens_at: '2026-11-24T09:00:00.000Z', max_team_members: '12' });
    expect(await me(null)).toEqual({
      status: 401,
      cache: 'no-store',
      body: { error: 'auth', settings: { opensAt: '2026-11-24T09:00:00.000Z', closesAt: null, maxTeamMembers: 12 }, news: { latestId: 2 }, support: { email: config.accounts.ownerEmails[0] }, quiz: [] },
    });
  });

  it('answers the player without a team, the default settings and no news', async () => {
    const seeded = await seedPlayer(db.pool, { name: 'Ana Silva' });
    expect((await me(seeded.cookie)).body).toEqual({
      player: { id: seeded.id, name: 'Ana Silva', email: seeded.email, role: 'player', hidden: false },
      team: null,
      settings: { opensAt: null, closesAt: null, maxTeamMembers: config.teams.maxMembers },
      news: { latestId: null },
      support: { email: config.accounts.ownerEmails[0] },
      quiz: [],
    });
  });

  it('carries the published quiz questions by balloon and position, without the right answers, to players and visitors alike (Plan 4d)', async () => {
    const second = await seedQuestion(db.pool, { balloon: 2, body: 'Callisto is a herbicide for which crop above all?', options: ['Rice', 'Maize', 'Cotton', 'Potatoes'], correct: 1, position: 2 });
    const first = await seedQuestion(db.pool, { balloon: 2, body: 'Which of these is a Syngenta seeds brand?', options: ['Pioneer', 'NK', 'DEKALB', 'Asgrow'], correct: 1, position: 1 });
    const basel = await seedQuestion(db.pool, { position: 1 });
    await seedQuestion(db.pool, { balloon: 1, body: 'A draft', published: false });
    const seeded = await seedPlayer(db.pool, { name: 'Ana Silva' });
    const expected = [
      { id: basel, balloon: 1, body: "Where is Syngenta's head office?", options: ['Zurich', 'Basel', 'Geneva', 'Bern'] },
      { id: first, balloon: 2, body: 'Which of these is a Syngenta seeds brand?', options: ['Pioneer', 'NK', 'DEKALB', 'Asgrow'] },
      { id: second, balloon: 2, body: 'Callisto is a herbicide for which crop above all?', options: ['Rice', 'Maize', 'Cotton', 'Potatoes'] },
    ];
    expect((await me(seeded.cookie)).body.quiz).toEqual(expected);
    expect((await me(null)).body.quiz).toEqual(expected);
  });

  it('answers the team with its rank, total and how far behind the team above it is', async () => {
    const drupal = await seedTeam(db.pool, { name: 'Drupal', icon: 'wave', color: '#ffaa00' });
    const gauchos = await seedTeam(db.pool, { name: 'DM Argentina', nickname: 'Los Gauchos' });
    const scores = [[drupal, 5300], [drupal, 5300], [drupal, 5300], [gauchos, 6000], [gauchos, 5000], [gauchos, 4360]];
    let n = 0;
    for (const [team, score] of scores) {
      n += 1;
      const diver = await seedPlayer(db.pool, { name: `Diver ${n}`, teamId: team.id, session: false });
      await seedRun(db.pool, diver.id, { score });
    }
    const seeded = await seedPlayer(db.pool, { name: 'Ana Silva', teamId: gauchos.id });
    await setCaptain(db.pool, gauchos.id, seeded.id);
    expect((await me(seeded.cookie)).body.team).toEqual({
      id: gauchos.id,
      name: 'DM Argentina',
      nickname: 'Los Gauchos',
      icon: 'compass',
      color: gauchos.color,
      captainId: seeded.id,
      inviteCode: gauchos.inviteCode,
      members: 4,
      finishers: 3,
      total: 15360,
      rank: 2,
      behind: { team: { id: drupal.id, name: 'Drupal', nickname: null, icon: 'wave', color: '#ffaa00' }, points: 540 },
    });
  });

  it('me carries the team\'s invite code', async () => {
    const team = await seedTeam(db.pool);
    const seeded = await seedPlayer(db.pool, { teamId: team.id });
    expect(team.inviteCode).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{6}$/);
    expect((await me(seeded.cookie)).body.team.inviteCode).toBe(team.inviteCode);
  });

  it('leaves a team without points unranked', async () => {
    const team = await seedTeam(db.pool);
    const seeded = await seedPlayer(db.pool, { teamId: team.id });
    expect((await me(seeded.cookie)).body.team).toMatchObject({ rank: null, total: 0, finishers: 0, behind: null });
    await seedRun(db.pool, seeded.id, { score: 4000 });
    expect((await me(seeded.cookie)).body.team).toMatchObject({ rank: 1, total: 4000, finishers: 1, behind: null });
  });

  it('refuses an expired session', async () => {
    const seeded = await seedPlayer(db.pool);
    await db.pool.query("update sessions set expires_at = now() - interval '1 minute'");
    expect((await me(seeded.cookie)).status).toBe(401);
  });
});
