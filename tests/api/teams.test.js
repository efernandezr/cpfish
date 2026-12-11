import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { useTestDatabase } from './helpers/db.js';
import { postJson, getAs, read } from './helpers/requests.js';
import { seedTeam, seedPlayer, seedRun, setCaptain, setSettings } from './helpers/seed.js';
import { GET as teamsGet, POST as teamsPost } from '../../api/teams/[action].js';
import { GET as teamGet, POST as teamPost } from '../../api/team/[action].js';

const db = await useTestDatabase('teams');
const list = async (cookie) => read(await teamsGet(getAs('/api/teams/list', cookie)));
const join = async (cookie, teamId) => read(await teamsPost(postJson('/api/teams/join', { teamId }, { cookie })));
const roster = async (cookie) => read(await teamGet(getAs('/api/team/members', cookie)));
const captainCall = async (action, cookie, body) => read(await teamPost(postJson(`/api/team/${action}`, body, { cookie })));
const UNKNOWN = '00000000-0000-4000-8000-000000000000';

describe.skipIf(!db)('GET /api/teams/list and POST /api/teams/join', () => {
  it('lists every team by the name shown large, with members, finishers and full', async () => {
    const gauchos = await seedTeam(db.pool, { name: 'DM Argentina', nickname: 'Los Gauchos' });
    const drupal = await seedTeam(db.pool, { name: 'Drupal', icon: 'wave', color: '#ffaa00' });
    await setSettings(db.pool, { max_team_members: '2' });
    const ana = await seedPlayer(db.pool, { name: 'Ana Silva', teamId: drupal.id });
    const hidden = await seedPlayer(db.pool, { name: 'Hidden', teamId: drupal.id, hidden: true, session: false });
    await seedRun(db.pool, ana.id, { score: 5000 });
    await seedRun(db.pool, hidden.id, { score: 9000 });
    const answer = await list(ana.cookie);
    expect(answer).toMatchObject({ status: 200, cache: 'no-store' });
    expect(answer.body.rows).toEqual([
      { id: drupal.id, name: 'Drupal', nickname: null, icon: 'wave', color: '#ffaa00', members: 2, finishers: 1, full: true },
      { id: gauchos.id, name: 'DM Argentina', nickname: 'Los Gauchos', icon: 'compass', color: gauchos.color, members: 0, finishers: 0, full: false },
    ]);
  });

  it('needs a session', async () => {
    expect(await list(null)).toMatchObject({ status: 401, body: { error: 'auth' } });
    expect(await join(null, UNKNOWN)).toMatchObject({ status: 401, body: { error: 'auth' } });
  });

  it('joins a team once; a player in a team cannot join another', async () => {
    const gauchos = await seedTeam(db.pool, { name: 'DM Argentina', nickname: 'Los Gauchos' });
    const drupal = await seedTeam(db.pool, { name: 'Drupal' });
    const ana = await seedPlayer(db.pool, { name: 'Ana Silva' });
    expect(await join(ana.cookie, gauchos.id)).toEqual({
      status: 200,
      cache: 'no-store',
      body: { team: { id: gauchos.id, name: 'DM Argentina', nickname: 'Los Gauchos', icon: 'compass', color: gauchos.color } },
    });
    expect(await join(ana.cookie, drupal.id)).toMatchObject({ status: 400, body: { error: 'in-team' } });
    const { rows } = await db.pool.query('select team_id from players where id = $1', [ana.id]);
    expect(rows[0].team_id).toBe(gauchos.id);
  });

  it('refuses a full team and an unknown one', async () => {
    const team = await seedTeam(db.pool);
    for (let i = 0; i < config.teams.maxMembers; i += 1) await seedPlayer(db.pool, { name: `Member ${i}`, teamId: team.id, session: false });
    const late = await seedPlayer(db.pool, { name: 'Late Diver' });
    expect(await join(late.cookie, team.id)).toMatchObject({ status: 400, body: { error: 'full' } });
    expect(await join(late.cookie, UNKNOWN)).toMatchObject({ status: 404, body: { error: 'team' } });
    expect(await join(late.cookie, 'not-a-uuid')).toMatchObject({ status: 404, body: { error: 'team' } });
    await setSettings(db.pool, { max_team_members: String(config.teams.maxMembers + 1) });
    expect((await join(late.cookie, team.id)).status).toBe(200);
  });

  it('gives the last place to one of two players joining at once', async () => {
    const team = await seedTeam(db.pool);
    await setSettings(db.pool, { max_team_members: '1' });
    const one = await seedPlayer(db.pool, { name: 'One' });
    const two = await seedPlayer(db.pool, { name: 'Two' });
    const answers = await Promise.all([join(one.cookie, team.id), join(two.cookie, team.id)]);
    expect(answers.map((answer) => answer.status).sort()).toEqual([200, 400]);
  });
});

describe.skipIf(!db)('GET /api/team/comms (Plan 4f)', () => {
  const comms = async (cookie, rank = null) => read(await teamGet(getAs(`/api/team/comms${rank ? `?rank=${rank}` : ''}`, cookie)));

  it('reports the teammates diving now and those who finished in the last ten minutes, newest first, never the caller, hidden or flagged', async () => {
    const team = await seedTeam(db.pool, { name: 'DM Argentina', nickname: 'Los Gauchos' });
    const ana = await seedPlayer(db.pool, { name: 'Ana Silva', teamId: team.id });
    const diego = await seedPlayer(db.pool, { name: 'Diego Herrera', teamId: team.id });
    const lucia = await seedPlayer(db.pool, { name: 'Lucia Romero', teamId: team.id });
    const hidden = await seedPlayer(db.pool, { name: 'Hidden One', teamId: team.id, hidden: true, session: false });
    // Diego started 3 minutes ago and is still diving; Lucia finished 4 minutes ago (and another
    // dive half an hour ago); Diego's flagged run, the hidden teammate's dive and Ana's own dive
    // never show.
    await seedRun(db.pool, diego.id, { status: 'active', minutesAgo: 1, minutes: 2 });
    await seedRun(db.pool, lucia.id, { score: 6900, minutesAgo: 4 });
    await seedRun(db.pool, lucia.id, { score: 7100, minutesAgo: 30 });
    await seedRun(db.pool, diego.id, { status: 'flagged', score: 9999, minutesAgo: 2 });
    await seedRun(db.pool, hidden.id, { score: 8000, minutesAgo: 1 });
    await seedRun(db.pool, ana.id, { status: 'active', minutesAgo: 0, minutes: 1 });
    const answer = await comms(ana.cookie);
    expect(answer).toMatchObject({ status: 200, cache: 'no-store' });
    expect(answer.body.recent.map(({ type, name, score }) => [type, name, score ?? null])).toEqual([
      ['started', 'Diego Herrera', null],
      ['finished', 'Lucia Romero', 6900],
    ]);
    for (const event of answer.body.recent) expect(Number.isNaN(Date.parse(event.at))).toBe(false);
    expect(answer.body).toMatchObject({ rank: 1, total: 7100, behind: null });
  });

  it('leads with a rank event when the team stands better than the rank the client sent, and never otherwise', async () => {
    const team = await seedTeam(db.pool, { name: 'DM Argentina', nickname: 'Los Gauchos' });
    const drupal = await seedTeam(db.pool, { name: 'Drupal', icon: 'wave', color: '#ffaa00' });
    const members = [];
    for (const name of ['Ana Silva', 'Bea Costa', 'Cai Lopez']) members.push(await seedPlayer(db.pool, { name, teamId: team.id }));
    for (const member of members) await seedRun(db.pool, member.id, { score: 6000, minutesAgo: 30 });
    for (const name of ['Dan Ross', 'Eva Lind', 'Fay Wu']) {
      const rival = await seedPlayer(db.pool, { name, teamId: drupal.id, session: false });
      await seedRun(db.pool, rival.id, { score: 7000, minutesAgo: 30 });
    }
    const [ana] = members;
    const better = await comms(ana.cookie, 3);
    expect(better.body).toMatchObject({ rank: 2, total: 18000, behind: { team: { id: drupal.id, name: 'Drupal' }, points: 3000 } });
    expect(better.body.recent).toHaveLength(1);
    expect(better.body.recent[0]).toMatchObject({ type: 'rank', rank: 2 });
    expect((await comms(ana.cookie, 2)).body.recent).toEqual([]);
    expect((await comms(ana.cookie, 1)).body.recent).toEqual([]);
    expect((await comms(ana.cookie)).body.recent).toEqual([]);
  });

  it('caps the events at config.comms.maxRecent', async () => {
    const team = await seedTeam(db.pool, { name: 'DM Argentina', nickname: 'Los Gauchos' });
    const ana = await seedPlayer(db.pool, { name: 'Ana Silva', teamId: team.id });
    for (let i = 1; i <= config.comms.maxRecent + 2; i += 1) {
      const mate = await seedPlayer(db.pool, { name: `Mate ${i}`, teamId: team.id, session: false });
      await seedRun(db.pool, mate.id, { status: 'active', minutesAgo: 0, minutes: i / 10 });
    }
    expect((await comms(ana.cookie)).body.recent).toHaveLength(config.comms.maxRecent);
  });

  it('answers no-team to a player without one, and refuses a call without a session', async () => {
    const loner = await seedPlayer(db.pool, { name: 'Loner' });
    expect(await comms(loner.cookie)).toMatchObject({ status: 400, body: { error: 'no-team' } });
    expect((await comms(null)).status).toBe(401);
  });
});

describe.skipIf(!db)('the team page calls', () => {
  async function gauchosWithCaptain() {
    const team = await seedTeam(db.pool, { name: 'DM Argentina', nickname: 'Los Gauchos' });
    const lucia = await seedPlayer(db.pool, { name: 'Lucia Romero', teamId: team.id });
    const ana = await seedPlayer(db.pool, { name: 'Ana Silva', teamId: team.id });
    const mateo = await seedPlayer(db.pool, { name: 'Mateo Lopez', teamId: team.id });
    await setCaptain(db.pool, team.id, lucia.id);
    return { team, lucia, ana, mateo };
  }

  it('shows every member the roster: best score first, finished, last dive, and the team rank', async () => {
    const { team, lucia, ana, mateo } = await gauchosWithCaptain();
    await seedRun(db.pool, lucia.id, { score: 7300, minutesAgo: 30 });
    await seedRun(db.pool, ana.id, { score: 6450, minutesAgo: 20 });
    await seedRun(db.pool, ana.id, { status: 'flagged', score: 9999, minutesAgo: 10 });
    await seedRun(db.pool, mateo.id, { status: 'active', minutesAgo: 5 });
    const answer = await roster(ana.cookie);
    expect(answer.status).toBe(200);
    expect(answer.body.team).toEqual({ id: team.id, name: 'DM Argentina', nickname: 'Los Gauchos', icon: 'compass', color: team.color, captainId: lucia.id, inviteCode: team.inviteCode });
    expect(answer.body).toMatchObject({ rank: 1, total: 13750 });
    expect(answer.body.members.map(({ name, finished, bestScore }) => [name, finished, bestScore])).toEqual([
      ['Lucia Romero', true, 7300],
      ['Ana Silva', true, 6450],
      ['Mateo Lopez', false, null],
    ]);
    const [, anaRow, mateoRow] = answer.body.members;
    expect(new Date(anaRow.lastDiveAt).getTime()).toBeGreaterThan(Date.now() - 16 * 60_000);
    expect(mateoRow.lastDiveAt).not.toBeNull();
    const fresh = await seedPlayer(db.pool, { name: 'Zoe New', teamId: team.id });
    expect((await roster(fresh.cookie)).body.members.at(-1)).toMatchObject({ name: 'Zoe New', finished: false, bestScore: null, lastDiveAt: null });
  });

  it('answers no-team to a player without one', async () => {
    const loner = await seedPlayer(db.pool, { name: 'Loner' });
    expect(await roster(loner.cookie)).toMatchObject({ status: 400, body: { error: 'no-team' } });
  });

  it('lets the captain remove a member, who then has no team', async () => {
    const { lucia, mateo } = await gauchosWithCaptain();
    expect(await captainCall('remove', lucia.cookie, { playerId: mateo.id })).toMatchObject({ status: 204, body: null });
    expect((await roster(mateo.cookie)).body).toEqual({ error: 'no-team' });
  });

  it('refuses remove to a member who is not the captain, for the captain themselves, and for an outsider', async () => {
    const { lucia, ana, mateo } = await gauchosWithCaptain();
    expect(await captainCall('remove', ana.cookie, { playerId: mateo.id })).toMatchObject({ status: 403, body: { error: 'captain' } });
    expect(await captainCall('remove', lucia.cookie, { playerId: lucia.id })).toMatchObject({ status: 400, body: { error: 'self' } });
    const outsider = await seedPlayer(db.pool, { name: 'Outsider' });
    expect(await captainCall('remove', lucia.cookie, { playerId: outsider.id })).toMatchObject({ status: 400, body: { error: 'not-member' } });
    expect(await captainCall('remove', lucia.cookie, { playerId: 'nope' })).toMatchObject({ status: 400, body: { error: 'not-member' } });
  });

  it('refuses remove and captain for a member who has moved to another team since', async () => {
    const { lucia, mateo } = await gauchosWithCaptain();
    const drupal = await seedTeam(db.pool, { name: 'Drupal' });
    await db.pool.query('update players set team_id = $1 where id = $2', [drupal.id, mateo.id]);
    expect(await captainCall('remove', lucia.cookie, { playerId: mateo.id })).toMatchObject({ status: 400, body: { error: 'not-member' } });
    expect(await captainCall('captain', lucia.cookie, { playerId: mateo.id })).toMatchObject({ status: 400, body: { error: 'not-member' } });
    const { rows } = await db.pool.query('select team_id from players where id = $1', [mateo.id]);
    expect(rows[0].team_id).toBe(drupal.id);
  });

  it('hands the captain role to a member, who then acts as captain', async () => {
    const { team, lucia, ana, mateo } = await gauchosWithCaptain();
    expect(await captainCall('captain', ana.cookie, { playerId: ana.id })).toMatchObject({ status: 403, body: { error: 'captain' } });
    expect((await captainCall('captain', lucia.cookie, { playerId: ana.id })).status).toBe(204);
    expect((await roster(ana.cookie)).body.team.captainId).toBe(ana.id);
    expect(await captainCall('remove', lucia.cookie, { playerId: mateo.id })).toMatchObject({ status: 403 });
    expect((await captainCall('remove', ana.cookie, { playerId: mateo.id })).status).toBe(204);
    const outsider = await seedPlayer(db.pool, { name: 'Outsider' });
    expect(await captainCall('captain', ana.cookie, { playerId: outsider.id })).toMatchObject({ status: 400, body: { error: 'not-member' } });
    const { rows } = await db.pool.query('select captain_id from teams where id = $1', [team.id]);
    expect(rows[0].captain_id).toBe(ana.id);
  });

  it('lets the captain set the nickname, unique on its lowercased key', async () => {
    const { team, lucia, ana } = await gauchosWithCaptain();
    await seedTeam(db.pool, { name: 'Drupal', nickname: 'La Ola' });
    expect(await captainCall('nickname', lucia.cookie, { nickname: '  Los   Pumas ' })).toEqual({
      status: 200,
      cache: 'no-store',
      body: { team: { id: team.id, name: 'DM Argentina', nickname: 'Los Pumas', icon: 'compass', color: team.color } },
    });
    expect(await captainCall('nickname', lucia.cookie, { nickname: 'la ola' })).toMatchObject({ status: 409, body: { error: 'nickname-taken' } });
    expect(await captainCall('nickname', lucia.cookie, { nickname: 'L' })).toMatchObject({ status: 400, body: { error: 'nickname' } });
    expect(await captainCall('nickname', lucia.cookie, { nickname: 'x'.repeat(25) })).toMatchObject({ status: 400, body: { error: 'nickname' } });
    expect(await captainCall('nickname', ana.cookie, { nickname: 'Members Pick' })).toMatchObject({ status: 403, body: { error: 'captain' } });
  });

  it('answers 404 for an unknown action', async () => {
    const { lucia } = await gauchosWithCaptain();
    expect(await captainCall('delete', lucia.cookie, {})).toMatchObject({ status: 404, body: { error: 'action' } });
    expect(await read(await teamsGet(getAs('/api/teams/join', lucia.cookie)))).toMatchObject({ status: 404 });
  });
});
