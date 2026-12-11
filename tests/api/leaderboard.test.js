import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { useTestDatabase } from './helpers/db.js';
import { getAs, read } from './helpers/requests.js';
import { seedTeam, seedPlayer, seedRun } from './helpers/seed.js';
import { GET } from '../../api/leaderboard.js';

const db = await useTestDatabase('leaderboard');
const board = async (query, cookie = null) => read(await GET(getAs(`/api/leaderboard${query}`, cookie)));
const shown = ({ id, name, nickname, icon, color }) => ({ id, name, nickname, icon, color });

describe.skipIf(!db)('GET /api/leaderboard', () => {
  it('lists players by best finished score with their team, ties to the earlier finish, never cached', async () => {
    const gauchos = await seedTeam(db.pool, { name: 'DM Argentina', nickname: 'Los Gauchos' });
    const ana = await seedPlayer(db.pool, { name: 'Ana Silva', teamId: gauchos.id });
    const bo = await seedPlayer(db.pool, { name: 'Bo Lee', teamId: gauchos.id });
    const cy = await seedPlayer(db.pool, { name: 'Cy Ng' });
    await seedRun(db.pool, ana.id, { score: 6000, minutesAgo: 30 });
    await seedRun(db.pool, ana.id, { score: 7100, minutesAgo: 20 });
    await seedRun(db.pool, bo.id, { score: 7100, minutesAgo: 25 });
    await seedRun(db.pool, cy.id, { score: 5000, minutesAgo: 5 });
    await seedRun(db.pool, cy.id, { status: 'flagged', score: 9000, minutesAgo: 1 });
    await seedRun(db.pool, cy.id, { status: 'active', minutesAgo: 0 });
    const answer = await board('?view=players');
    expect(answer.status).toBe(200);
    expect(answer.cache).toBe('no-store');
    expect(answer.body).toEqual({
      rows: [
        { rank: 1, name: 'Bo Lee', team: shown(gauchos), bestScore: 7100 },
        { rank: 2, name: 'Ana Silva', team: shown(gauchos), bestScore: 7100 },
        { rank: 3, name: 'Cy Ng', team: null, bestScore: 5000 },
      ],
      you: null,
      finishedDives: 4,
    });
  });

  it('adds the session player as "you", null without a session or a finished run', async () => {
    const ana = await seedPlayer(db.pool, { name: 'Ana Silva' });
    const bo = await seedPlayer(db.pool, { name: 'Bo Lee' });
    await seedRun(db.pool, ana.id, { score: 6000 });
    await seedRun(db.pool, bo.id, { status: 'active' });
    expect((await board('?view=players', ana.cookie)).body.you).toEqual({ rank: 1, bestScore: 6000 });
    expect((await board('?view=players', bo.cookie)).body.you).toBeNull();
    expect((await board('?view=players')).body.you).toBeNull();
  });

  it('shows the top 50, and "you" below them', async () => {
    let last;
    for (let i = 0; i < 52; i += 1) {
      last = await seedPlayer(db.pool, { name: `Diver ${i}`, session: i === 51 });
      await seedRun(db.pool, last.id, { score: 9000 - i });
    }
    const answer = await board('?view=players', last.cookie);
    expect(answer.body.rows).toHaveLength(config.server.boardSize);
    expect(answer.body.rows.at(-1)).toMatchObject({ rank: 50, name: 'Diver 49' });
    expect(answer.body.you).toEqual({ rank: 52, bestScore: 8949 });
  });

  it('leaves hidden players off the board, out of "you" and out of the finished dives', async () => {
    const hidden = await seedPlayer(db.pool, { name: 'Rude Name', hidden: true });
    const ana = await seedPlayer(db.pool, { name: 'Ana Silva' });
    await seedRun(db.pool, hidden.id, { score: 9000 });
    await seedRun(db.pool, ana.id, { score: 5000 });
    const answer = await board('?view=players', hidden.cookie);
    expect(answer.body).toEqual({ rows: [{ rank: 1, name: 'Ana Silva', team: null, bestScore: 5000 }], you: null, finishedDives: 1 });
  });

  it('ranks teams by the sum of their members best scores, the others after them', async () => {
    const drupal = await seedTeam(db.pool, { name: 'Drupal', icon: 'wave', color: '#ffaa00' });
    const gauchos = await seedTeam(db.pool, { name: 'DM Argentina', nickname: 'Los Gauchos' });
    const fresh = await seedTeam(db.pool, { name: 'New Team' });
    const scores = { [drupal.id]: [5300, 5300, 5300], [gauchos.id]: [6000, 5000, 4360, null] };
    let n = 0;
    for (const [teamId, list] of Object.entries(scores)) {
      for (const score of list) {
        n += 1;
        const player = await seedPlayer(db.pool, { name: `Diver ${n}`, teamId, session: false });
        if (score !== null) await seedRun(db.pool, player.id, { score, minutesAgo: 60 - n });
        // A worse later run never lowers a best score.
        if (score !== null) await seedRun(db.pool, player.id, { score: 100, minutesAgo: 1 });
      }
    }
    const one = await seedPlayer(db.pool, { name: 'Solo', teamId: fresh.id, session: false });
    await seedRun(db.pool, one.id, { score: 9999 });
    const hidden = await seedPlayer(db.pool, { name: 'Hidden', teamId: fresh.id, hidden: true, session: false });
    await seedRun(db.pool, hidden.id, { score: 9999 });
    const answer = await board('?view=teams');
    expect(answer.status).toBe(200);
    expect(answer.cache).toBe('no-store');
    expect(answer.body.rows).toEqual([
      { ...shown(drupal), rank: 1, members: 3, finishers: 3, total: 15900 },
      { ...shown(gauchos), rank: 2, members: 4, finishers: 3, total: 15360 },
      { ...shown(fresh), rank: 3, members: 1, finishers: 1, total: 9999 },
    ]);
  });

  it('a team with one finished member is ranked by its total', async () => {
    const team = await seedTeam(db.pool, { name: 'Solo Team' });
    const one = await seedPlayer(db.pool, { name: 'Solo', teamId: team.id, session: false });
    await seedRun(db.pool, one.id, { score: 5000 });
    expect((await board('?view=teams')).body.rows).toEqual([{ ...shown(team), rank: 1, members: 1, finishers: 1, total: 5000 }]);
  });

  it("a hidden member's score leaves the total", async () => {
    const team = await seedTeam(db.pool, { name: 'Mixed Team' });
    const shownMember = await seedPlayer(db.pool, { name: 'Shown', teamId: team.id, session: false });
    const hidden = await seedPlayer(db.pool, { name: 'Hidden', teamId: team.id, hidden: true, session: false });
    await seedRun(db.pool, shownMember.id, { score: 3000 });
    await seedRun(db.pool, hidden.id, { score: 9000 });
    expect((await board('?view=teams')).body.rows).toEqual([{ ...shown(team), rank: 1, members: 1, finishers: 1, total: 3000 }]);
  });

  it('lists a team without members as unranked', async () => {
    const empty = await seedTeam(db.pool, { name: 'Empty Team' });
    expect((await board('?view=teams')).body.rows).toEqual([{ ...shown(empty), rank: null, members: 0, finishers: 0, total: 0 }]);
  });

  it('refuses an unknown view', async () => {
    expect(await board('?view=fish')).toMatchObject({ status: 400, body: { error: 'view' } });
  });
});
