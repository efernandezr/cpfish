import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { useTestDatabase } from './helpers/db.js';
import { sendJson, getAs, read } from './helpers/requests.js';
import { email, seedTeam, seedPlayer, seedRun, seedQuestion, setCaptain, TEST_PASSWORD } from './helpers/seed.js';
import { GET, POST, PATCH, DELETE } from '../../api/admin/[resource].js';
import { GET as thanksGet } from '../../api/thanks.js';
import { POST as authPost, GET as authGet } from '../../api/auth/[action].js';

const db = await useTestDatabase('admin');
const HANDLERS = { POST, PATCH, DELETE };
const call = async (method, resource, body, cookie) =>
  read(await (method === 'GET' ? GET(getAs(`/api/admin/${resource}${body ?? ''}`, cookie)) : HANDLERS[method](sendJson(method, `/api/admin/${resource}`, body, { cookie }))));
const admin = () => seedPlayer(db.pool, { name: 'Org Admin', role: 'admin' });
const newTeam = { name: 'Data and Analytics', nickname: 'Sonar Squad', icon: 'compass', color: '#ab2e78' };

describe.skipIf(!db)('admin routes: who may call them', () => {
  it('answers 401 without a session and 403 to a player, for every resource and method', async () => {
    const ana = await seedPlayer(db.pool, { name: 'Ana Silva' });
    for (const resource of ['teams', 'players', 'questions', 'thanks', 'settings']) {
      expect(await call('GET', resource, '', null)).toMatchObject({ status: 401, body: { error: 'auth' } });
      expect(await call('GET', resource, '', ana.cookie)).toMatchObject({ status: 403, body: { error: 'role' } });
    }
    expect(await call('POST', 'teams', newTeam, ana.cookie)).toMatchObject({ status: 403, body: { error: 'role' } });
    expect(await call('PATCH', 'settings', { maxTeamMembers: 5 }, ana.cookie)).toMatchObject({ status: 403 });
  });

  it('answers 404 for an unknown resource and 405 for a method a resource does not take', async () => {
    const boss = await admin();
    expect(await call('GET', 'secrets', '', boss.cookie)).toMatchObject({ status: 404, body: { error: 'resource' } });
    expect(await call('GET', 'news', '', boss.cookie)).toMatchObject({ status: 404, body: { error: 'resource' } });
    expect(await call('GET', 'constructor', '', boss.cookie)).toMatchObject({ status: 404, body: { error: 'resource' } });
    expect(await call('DELETE', 'players', { id: boss.id }, boss.cookie)).toMatchObject({ status: 405, body: { error: 'method' } });
    expect(await call('POST', 'settings', {}, boss.cookie)).toMatchObject({ status: 405, body: { error: 'method' } });
  });
});

describe.skipIf(!db)('admin teams', () => {
  it('creates a team with a captain by email, who moves in and stops captaining elsewhere', async () => {
    const boss = await admin();
    const old = await seedTeam(db.pool, { name: 'Old Team' });
    const priya = await seedPlayer(db.pool, { name: 'Priya Shah', teamId: old.id, session: false });
    await setCaptain(db.pool, old.id, priya.id);
    const answer = await call('POST', 'teams', { ...newTeam, name: '  Data   and Analytics ', captainEmail: ` ${priya.email.toUpperCase()}` }, boss.cookie);
    expect(answer).toMatchObject({ status: 201, cache: 'no-store' });
    expect(answer.body.team).toEqual({
      id: expect.any(String),
      name: 'Data and Analytics',
      nickname: 'Sonar Squad',
      icon: 'compass',
      color: '#ab2e78',
      captain: { id: priya.id, name: 'Priya Shah' },
      members: 1,
      finishers: 0,
      total: 0,
      inviteCode: expect.stringMatching(/^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{6}$/),
      madeByPlayer: false,
    });
    const { rows } = await db.pool.query('select captain_id from teams where id = $1', [old.id]);
    expect(rows[0].captain_id).toBeNull();
  });

  it('a team the admin creates gets an invite code', async () => {
    const boss = await admin();
    const one = await call('POST', 'teams', newTeam, boss.cookie);
    const two = await call('POST', 'teams', { ...newTeam, name: 'Second Team', nickname: null }, boss.cookie);
    expect(one.body.team.inviteCode).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{6}$/);
    expect(two.body.team.inviteCode).not.toBe(one.body.team.inviteCode);
    const { rows } = await db.pool.query('select invite_code, made_by_player from teams where id = $1', [one.body.team.id]);
    expect(rows[0]).toEqual({ invite_code: one.body.team.inviteCode, made_by_player: false });
  });

  it('sets team_joined_at when an admin moves a player into a team', async () => {
    const boss = await admin();
    const team = await seedTeam(db.pool, { name: 'Joiners' });
    const ana = await seedPlayer(db.pool, { name: 'Ana Silva', session: false });
    expect((await db.pool.query('select team_joined_at from players where id = $1', [ana.id])).rows[0].team_joined_at).toBeNull();
    await call('PATCH', 'players', { id: ana.id, teamId: team.id }, boss.cookie);
    expect((await db.pool.query('select team_joined_at from players where id = $1', [ana.id])).rows[0].team_joined_at).toBeInstanceOf(Date);
  });

  it('creates a team without a nickname or a captain', async () => {
    const boss = await admin();
    const answer = await call('POST', 'teams', { name: 'Drupal', icon: 'wave', color: '#ffaa00' }, boss.cookie);
    expect(answer.body.team).toMatchObject({ name: 'Drupal', nickname: null, captain: null, members: 0 });
  });

  it('refuses a taken name or nickname, an unknown captain, and bad fields', async () => {
    const boss = await admin();
    await call('POST', 'teams', newTeam, boss.cookie);
    expect(await call('POST', 'teams', { ...newTeam, name: 'DATA AND ANALYTICS', nickname: 'Other' }, boss.cookie)).toMatchObject({ status: 409, body: { error: 'name-taken' } });
    expect(await call('POST', 'teams', { ...newTeam, name: 'Other Team', nickname: 'sonar squad' }, boss.cookie)).toMatchObject({ status: 409, body: { error: 'nickname-taken' } });
    expect(await call('POST', 'teams', { ...newTeam, name: 'Third Team', nickname: null, captainEmail: email('nobody') }, boss.cookie)).toMatchObject({ status: 404, body: { error: 'captain' } });
    expect(await call('POST', 'teams', { ...newTeam, name: 'X' }, boss.cookie)).toMatchObject({ status: 400, body: { error: 'name' } });
    expect(await call('POST', 'teams', { ...newTeam, name: 'Team Four', nickname: 'x'.repeat(25) }, boss.cookie)).toMatchObject({ status: 400, body: { error: 'nickname' } });
    expect(await call('POST', 'teams', { ...newTeam, name: 'Team Four', nickname: null, icon: 'rocket' }, boss.cookie)).toMatchObject({ status: 400, body: { error: 'icon' } });
    expect(await call('POST', 'teams', { ...newTeam, name: 'Team Four', nickname: null, color: '#000000' }, boss.cookie)).toMatchObject({ status: 400, body: { error: 'color' } });
  });

  it('lists teams with captain, members, finishers and total', async () => {
    const boss = await admin();
    const team = await seedTeam(db.pool, { name: 'DM Argentina', nickname: 'Los Gauchos' });
    const lucia = await seedPlayer(db.pool, { name: 'Lucia Romero', teamId: team.id, session: false });
    const ana = await seedPlayer(db.pool, { name: 'Ana Silva', teamId: team.id, session: false });
    await seedPlayer(db.pool, { name: 'Hidden', teamId: team.id, hidden: true, session: false });
    await setCaptain(db.pool, team.id, lucia.id);
    await seedRun(db.pool, lucia.id, { score: 7300 });
    await seedRun(db.pool, ana.id, { score: 6450 });
    expect((await call('GET', 'teams', '', boss.cookie)).body.rows).toEqual([
      { id: team.id, name: 'DM Argentina', nickname: 'Los Gauchos', icon: 'compass', color: team.color, captain: { id: lucia.id, name: 'Lucia Romero' }, members: 3, finishers: 2, total: 13750, inviteCode: team.inviteCode, madeByPlayer: false },
    ]);
  });

  it('edits both names, icon, color and the captain, who must be a member; null clears', async () => {
    const boss = await admin();
    const team = await seedTeam(db.pool, { name: 'DM Argentina', nickname: 'Los Gauchos' });
    const ana = await seedPlayer(db.pool, { name: 'Ana Silva', teamId: team.id, session: false });
    const outsider = await seedPlayer(db.pool, { name: 'Outsider', session: false });
    const edited = await call('PATCH', 'teams', { id: team.id, name: 'DM Chile', nickname: 'Los Andes', icon: 'kelp', color: '#7fca3f', captainId: ana.id }, boss.cookie);
    expect(edited.body.team).toMatchObject({ name: 'DM Chile', nickname: 'Los Andes', icon: 'kelp', color: '#7fca3f', captain: { id: ana.id, name: 'Ana Silva' } });
    expect(await call('PATCH', 'teams', { id: team.id, captainId: outsider.id }, boss.cookie)).toMatchObject({ status: 400, body: { error: 'not-member' } });
    // The refused captain changes nothing else sent with it (one guarded update, Plan 4b).
    expect(await call('PATCH', 'teams', { id: team.id, nickname: 'Los Lagos', captainId: outsider.id }, boss.cookie)).toMatchObject({ status: 400, body: { error: 'not-member' } });
    expect(await call('PATCH', 'teams', { id: team.id, captainId: 'not-an-id' }, boss.cookie)).toMatchObject({ status: 400, body: { error: 'not-member' } });
    expect((await call('GET', 'teams', '', boss.cookie)).body.rows[0]).toMatchObject({ nickname: 'Los Andes', captain: { id: ana.id } });
    expect((await call('PATCH', 'teams', { id: team.id, nickname: '', captainId: null }, boss.cookie)).body.team).toMatchObject({ nickname: null, captain: null });
    expect(await call('PATCH', 'teams', { id: '00000000-0000-4000-8000-000000000000', name: 'Gone' }, boss.cookie)).toMatchObject({ status: 404, body: { error: 'team' } });
    await seedTeam(db.pool, { name: 'Drupal' });
    expect(await call('PATCH', 'teams', { id: team.id, name: 'drupal' }, boss.cookie)).toMatchObject({ status: 409, body: { error: 'name-taken' } });
  });

  it('deletes a team only when it has no members', async () => {
    const boss = await admin();
    const team = await seedTeam(db.pool);
    const ana = await seedPlayer(db.pool, { name: 'Ana Silva', teamId: team.id, session: false });
    expect(await call('DELETE', 'teams', { id: team.id }, boss.cookie)).toMatchObject({ status: 400, body: { error: 'not-empty' } });
    await call('PATCH', 'players', { id: ana.id, teamId: null }, boss.cookie);
    expect(await call('DELETE', 'teams', { id: team.id }, boss.cookie)).toMatchObject({ status: 204, body: null });
    expect(await call('DELETE', 'teams', { id: team.id }, boss.cookie)).toMatchObject({ status: 404, body: { error: 'team' } });
  });
});

describe.skipIf(!db)('admin players', () => {
  it('lists players with team, role, runs, best score and last dive, searched by name or email', async () => {
    const boss = await admin();
    const team = await seedTeam(db.pool, { name: 'DM Argentina', nickname: 'Los Gauchos' });
    const ana = await seedPlayer(db.pool, { name: 'Ana Silva', teamId: team.id, session: false });
    await seedRun(db.pool, ana.id, { score: 6450 });
    await seedRun(db.pool, ana.id, { status: 'active' });
    const all = await call('GET', 'players', '', boss.cookie);
    expect(all.body.rows.map((row) => row.name)).toEqual(['Ana Silva', 'Org Admin']);
    expect(all.body.rows[0]).toEqual({
      id: ana.id,
      name: 'Ana Silva',
      email: ana.email,
      team: { id: team.id, name: 'DM Argentina', nickname: 'Los Gauchos', icon: 'compass', color: team.color },
      role: 'player',
      hidden: false,
      runs: 2,
      bestScore: 6450,
      lastDiveAt: expect.any(String),
    });
    expect((await call('GET', 'players', '?q=SILVA', boss.cookie)).body.rows.map((row) => row.name)).toEqual(['Ana Silva']);
    expect((await call('GET', 'players', '?q=org.admin@', boss.cookie)).body.rows.map((row) => row.name)).toEqual(['Org Admin']);
    expect((await call('GET', 'players', '?q=%25', boss.cookie)).body.rows).toEqual([]);
  });

  it('edits name, email, team, role and hidden; a moved captain stops captaining', async () => {
    const boss = await admin();
    const gauchos = await seedTeam(db.pool, { name: 'DM Argentina' });
    const drupal = await seedTeam(db.pool, { name: 'Drupal' });
    const ana = await seedPlayer(db.pool, { name: 'Ana Silva', teamId: gauchos.id, session: false });
    await setCaptain(db.pool, gauchos.id, ana.id);
    const answer = await call('PATCH', 'players', { id: ana.id, name: ' Ana  S. ', email: email('ana.s').toUpperCase(), teamId: drupal.id, role: 'admin', hidden: true }, boss.cookie);
    expect(answer.body.player).toMatchObject({ name: 'Ana S.', email: email('ana.s'), team: { id: drupal.id }, role: 'admin', hidden: true });
    const { rows } = await db.pool.query('select captain_id from teams where id = $1', [gauchos.id]);
    expect(rows[0].captain_id).toBeNull();
  });

  it('refuses a taken email and bad fields', async () => {
    const boss = await admin();
    const ana = await seedPlayer(db.pool, { name: 'Ana Silva', session: false });
    expect(await call('PATCH', 'players', { id: ana.id, email: boss.email }, boss.cookie)).toMatchObject({ status: 409, body: { error: 'email-taken' } });
    expect(await call('PATCH', 'players', { id: ana.id, email: 'ana@elsewhere.invalid' }, boss.cookie)).toMatchObject({ status: 400, body: { error: 'email' } });
    expect(await call('PATCH', 'players', { id: ana.id, name: '' }, boss.cookie)).toMatchObject({ status: 400, body: { error: 'name' } });
    expect(await call('PATCH', 'players', { id: ana.id, role: 'captain' }, boss.cookie)).toMatchObject({ status: 400, body: { error: 'role' } });
    expect(await call('PATCH', 'players', { id: ana.id, hidden: 'yes' }, boss.cookie)).toMatchObject({ status: 400, body: { error: 'hidden' } });
    expect(await call('PATCH', 'players', { id: ana.id, teamId: '00000000-0000-4000-8000-000000000000' }, boss.cookie)).toMatchObject({ status: 404, body: { error: 'team' } });
    expect(await call('PATCH', 'players', { id: ana.id, password: 'short' }, boss.cookie)).toMatchObject({ status: 400, body: { error: 'password' } });
    expect(await call('PATCH', 'players', { id: 'nope', name: 'X' }, boss.cookie)).toMatchObject({ status: 404, body: { error: 'player' } });
  });

  it('sets a new password, which ends every session of that player', async () => {
    const boss = await admin();
    const ana = await seedPlayer(db.pool, { name: 'Ana Silva' });
    expect((await call('PATCH', 'players', { id: ana.id, password: 'brand-new-password' }, boss.cookie)).status).toBe(200);
    const { rows } = await db.pool.query('select count(*)::int as sessions from sessions where player_id = $1', [ana.id]);
    expect(rows[0].sessions).toBe(0);
    const login = (password) => authPost(sendJson('POST', '/api/auth/login', { email: ana.email, password }));
    expect((await login('brand-new-password')).status).toBe(200);
    expect((await login(TEST_PASSWORD)).status).toBe(401);
  });
});

describe.skipIf(!db)('admin questions (Plan 4d)', () => {
  const maize = { balloon: 2, body: ' Callisto is a herbicide  for which crop above all? ', options: ['Rice', ' Maize', 'Cotton', 'Potatoes '], correct: 1 };
  const clean = { balloon: 2, body: 'Callisto is a herbicide for which crop above all?', options: ['Rice', 'Maize', 'Cotton', 'Potatoes'], correct: 1 };
  const pool = async (cookie) => (await read(await authGet(getAs('/api/auth/me', cookie)))).body.quiz;

  it('adds a question last in its balloon, cleaned and published, and lists every question by balloon and position', async () => {
    const boss = await admin();
    const first = await seedQuestion(db.pool, { balloon: 2, body: 'Which of these is a Syngenta seeds brand?', options: ['Pioneer', 'NK', 'DEKALB', 'Asgrow'], correct: 1, position: 1 });
    const basel = await seedQuestion(db.pool, { position: 1 });
    const added = await call('POST', 'questions', maize, boss.cookie);
    expect(added).toMatchObject({ status: 201, cache: 'no-store', body: { row: { ...clean, id: expect.any(Number), published: true, position: 2, createdAt: expect.any(String) } } });
    const draft = await call('POST', 'questions', { ...clean, balloon: 3, published: false }, boss.cookie);
    expect(draft.body.row).toMatchObject({ balloon: 3, published: false, position: 1 });
    const listed = (await call('GET', 'questions', '', boss.cookie)).body.rows;
    expect(listed.map((row) => [row.id, row.balloon, row.position, row.published])).toEqual([
      [basel, 1, 1, true],
      [first, 2, 1, true],
      [added.body.row.id, 2, 2, true],
      [draft.body.row.id, 3, 1, false],
    ]);
    // The game's pool skips the draft and never carries the right answer.
    const quiz = await pool(null);
    expect(quiz.map((row) => row.id)).toEqual([basel, first, added.body.row.id]);
    expect(Object.keys(quiz[0]).sort()).toEqual(['balloon', 'body', 'id', 'options']);
  });

  it('refuses a bad field with 400 text and a full balloon with 409 full', async () => {
    const boss = await admin();
    const bad = [
      { ...clean, balloon: 5 },
      { ...clean, body: '  ' },
      { ...clean, body: 'x'.repeat(config.quiz.maxQuestionChars + 1) },
      { ...clean, options: ['Rice', 'Maize', 'Cotton'] },
      { ...clean, options: ['Rice', 'Maize', 'Cotton', 'x'.repeat(config.quiz.maxOptionChars + 1)] },
      { ...clean, correct: 4 },
      { ...clean, published: 'yes' },
    ];
    for (const body of bad) expect(await call('POST', 'questions', body, boss.cookie), JSON.stringify(body)).toMatchObject({ status: 400, body: { error: 'text' } });
    for (let i = 0; i < config.quiz.maxPerBalloon; i += 1) await seedQuestion(db.pool, { balloon: 4, body: `Q${i}`, position: i + 1 });
    expect(await call('POST', 'questions', { ...clean, balloon: 4 }, boss.cookie)).toMatchObject({ status: 409, body: { error: 'full' } });
    expect((await call('POST', 'questions', { ...clean, balloon: 3 }, boss.cookie)).status).toBe(201);
  });

  it('edits any field but the balloon, moves a question, publishes and unpublishes, and answers 404 for an unknown id', async () => {
    const boss = await admin();
    const id = await seedQuestion(db.pool, { balloon: 2, position: 1 });
    const edited = await call('PATCH', 'questions', { id, body: ' New words ', correct: 3, balloon: 4 }, boss.cookie);
    expect(edited).toMatchObject({ status: 200, body: { row: { id, balloon: 2, body: 'New words', options: ['Zurich', 'Basel', 'Geneva', 'Bern'], correct: 3, published: true, position: 1 } } });
    expect((await call('PATCH', 'questions', { id, options: ['A', 'B', 'C', 'D'], position: 7 }, boss.cookie)).body.row).toMatchObject({ options: ['A', 'B', 'C', 'D'], position: 7 });
    expect((await call('PATCH', 'questions', { id, published: false }, boss.cookie)).body.row.published).toBe(false);
    expect(await pool(null)).toEqual([]);
    expect((await call('PATCH', 'questions', { id, published: true }, boss.cookie)).body.row.published).toBe(true);
    expect(await pool(null)).toHaveLength(1);
    expect(await call('PATCH', 'questions', { id, correct: 9 }, boss.cookie)).toMatchObject({ status: 400, body: { error: 'text' } });
    expect(await call('PATCH', 'questions', { id, position: -1 }, boss.cookie)).toMatchObject({ status: 400, body: { error: 'text' } });
    expect(await call('PATCH', 'questions', { id: 999, body: 'x' }, boss.cookie)).toMatchObject({ status: 404, body: { error: 'question' } });
    expect(await call('PATCH', 'questions', { id: 'abc', body: 'x' }, boss.cookie)).toMatchObject({ status: 404, body: { error: 'question' } });
  });

  it('deletes a question and keeps its answer events; a finished run keeps its count', async () => {
    const boss = await admin();
    const id = await seedQuestion(db.pool);
    const ana = await seedPlayer(db.pool, { name: 'Ana Silva', session: false });
    const runId = await seedRun(db.pool, ana.id, { status: 'finished', score: 5100, quizCorrect: 1, videos: 5 });
    await db.pool.query('insert into answer_events (run_id, question_id, choice, correct) values ($1, $2, 1, true)', [runId, id]);
    expect(await call('DELETE', 'questions', { id }, boss.cookie)).toMatchObject({ status: 204 });
    expect(await call('DELETE', 'questions', { id }, boss.cookie)).toMatchObject({ status: 404, body: { error: 'question' } });
    expect((await db.pool.query('select count(*)::int as count from answer_events')).rows[0].count).toBe(1);
    expect((await db.pool.query('select quiz_correct from runs where id = $1', [runId])).rows[0].quiz_correct).toBe(1);
  });
});

describe.skipIf(!db)('admin settings', () => {
  it('reads the defaults, stores dates as ISO and the team size cap, and clears a date', async () => {
    const boss = await admin();
    expect((await call('GET', 'settings', '', boss.cookie)).body).toEqual({ settings: { opensAt: null, closesAt: null, maxTeamMembers: config.teams.maxMembers } });
    const saved = await call('PATCH', 'settings', { opensAt: '2026-11-24T09:00:00Z', closesAt: '2026-12-07T18:00:00+01:00', maxTeamMembers: 25 }, boss.cookie);
    expect(saved.body.settings).toEqual({ opensAt: '2026-11-24T09:00:00.000Z', closesAt: '2026-12-07T17:00:00.000Z', maxTeamMembers: 25 });
    expect((await call('PATCH', 'settings', { opensAt: '' }, boss.cookie)).body.settings.opensAt).toBeNull();
  });

  it('refuses a date that does not parse and a cap that is not a positive whole number', async () => {
    const boss = await admin();
    expect(await call('PATCH', 'settings', { opensAt: 'next monday' }, boss.cookie)).toMatchObject({ status: 400, body: { error: 'settings' } });
    for (const maxTeamMembers of [0, 2.5, '20']) expect(await call('PATCH', 'settings', { maxTeamMembers }, boss.cookie)).toMatchObject({ status: 400 });
  });

  it('refuses a window that opens after it closes, checking a sent date against the stored one (Plan 4b)', async () => {
    const boss = await admin();
    const both = { opensAt: '2026-12-08T09:00:00Z', closesAt: '2026-12-07T18:00:00Z' };
    expect(await call('PATCH', 'settings', both, boss.cookie)).toMatchObject({ status: 400, body: { error: 'window' } });
    await call('PATCH', 'settings', { closesAt: '2026-12-07T18:00:00Z' }, boss.cookie);
    expect(await call('PATCH', 'settings', { opensAt: '2026-12-08T09:00:00Z' }, boss.cookie)).toMatchObject({ status: 400, body: { error: 'window' } });
    expect((await call('GET', 'settings', '', boss.cookie)).body.settings.opensAt).toBeNull();
    const fine = await call('PATCH', 'settings', { opensAt: '2026-11-24T09:00:00Z' }, boss.cookie);
    expect(fine.body.settings).toMatchObject({ opensAt: '2026-11-24T09:00:00.000Z', closesAt: '2026-12-07T18:00:00.000Z' });
    expect((await call('PATCH', 'settings', { closesAt: '' }, boss.cookie)).status).toBe(200);
  });
});

describe.skipIf(!db)('admin thanks (the thank-you board)', () => {
  const shown = async (cookie) => (await read(await thanksGet(getAs('/api/thanks', cookie)))).body.notes.map((note) => note.id);
  const note = async (playerId, body) => (await db.pool.query('insert into thank_notes (player_id, body) values ($1, $2) returning id', [playerId, body])).rows[0].id;

  it('lists every note newest first with its author and team, removed ones included', async () => {
    const boss = await admin();
    const team = await seedTeam(db.pool, { name: 'Martech' });
    const ana = await seedPlayer(db.pool, { name: 'Ana Silva', teamId: team.id });
    const bob = await seedPlayer(db.pool, { name: 'Bob Lone', session: false });
    const first = await note(ana.id, 'Thanks, team');
    const second = await note(bob.id, 'Great year');
    const answer = await call('GET', 'thanks', '', boss.cookie);
    expect(answer).toMatchObject({ status: 200, cache: 'no-store' });
    expect(answer.body.rows).toEqual([
      { id: second, body: 'Great year', createdAt: expect.any(String), removedAt: null, author: { name: 'Bob Lone', team: null }, removedBy: null },
      { id: first, body: 'Thanks, team', createdAt: expect.any(String), removedAt: null, author: { name: 'Ana Silva', team: 'Martech' }, removedBy: null },
    ]);
  });

  it('removes a note from the game, restores it, and checks the input', async () => {
    const boss = await admin();
    const ana = await seedPlayer(db.pool, { name: 'Ana Silva' });
    const id = await note(ana.id, 'Thank you all');
    expect(await shown(ana.cookie)).toEqual([id]);
    const removed = await call('PATCH', 'thanks', { id, removed: true }, boss.cookie);
    expect(removed.status).toBe(200);
    expect(removed.body.row).toMatchObject({ id, body: 'Thank you all', removedAt: expect.any(String), removedBy: 'Org Admin', author: { name: 'Ana Silva', team: null } });
    expect(await shown(ana.cookie)).toEqual([]);
    expect((await call('GET', 'thanks', '', boss.cookie)).body.rows[0].removedBy).toBe('Org Admin');
    const restored = await call('PATCH', 'thanks', { id, removed: false }, boss.cookie);
    expect(restored.body.row).toMatchObject({ id, removedAt: null, removedBy: null });
    expect(await shown(ana.cookie)).toEqual([id]);
    expect(await call('PATCH', 'thanks', { id, removed: 'yes' }, boss.cookie)).toMatchObject({ status: 400, body: { error: 'removed' } });
    expect(await call('PATCH', 'thanks', { id: 9999, removed: true }, boss.cookie)).toMatchObject({ status: 404, body: { error: 'note' } });
    expect(await call('PATCH', 'thanks', { id: 'abc', removed: true }, boss.cookie)).toMatchObject({ status: 404, body: { error: 'note' } });
  });

  it('does not re-stamp a note that is already removed, and answers 404 for an id past int4', async () => {
    const boss = await admin();
    const other = await seedPlayer(db.pool, { name: 'Second Admin', role: 'admin' });
    const ana = await seedPlayer(db.pool, { name: 'Ana Silva' });
    const id = await note(ana.id, 'Thank you all');
    const first = await call('PATCH', 'thanks', { id, removed: true }, boss.cookie);
    const again = await call('PATCH', 'thanks', { id, removed: true }, other.cookie);
    expect(again.status).toBe(200);
    expect(again.body.row.removedAt).toBe(first.body.row.removedAt);
    expect(again.body.row.removedBy).toBe(first.body.row.removedBy);
    expect(await call('PATCH', 'thanks', { id: 2147483648, removed: true }, boss.cookie)).toMatchObject({ status: 404, body: { error: 'note' } });
  });

  it('keeps players out and takes neither POST nor DELETE', async () => {
    const boss = await admin();
    const ana = await seedPlayer(db.pool, { name: 'Ana Silva' });
    const id = await note(ana.id, 'Hello');
    expect(await call('PATCH', 'thanks', { id, removed: true }, ana.cookie)).toMatchObject({ status: 403, body: { error: 'role' } });
    expect(await call('DELETE', 'thanks', { id }, boss.cookie)).toMatchObject({ status: 405, body: { error: 'method' } });
    expect(await call('POST', 'thanks', { body: 'x' }, boss.cookie)).toMatchObject({ status: 405, body: { error: 'method' } });
  });
});
