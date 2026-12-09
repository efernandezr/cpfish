import { describe, it, expect } from 'vitest';
import { useTestDatabase } from './helpers/db.js';
import { postJson, read } from './helpers/requests.js';
import { seedTeam, seedPlayer, setSettings } from './helpers/seed.js';
import { POST } from '../../api/runs/index.js';

const db = await useTestDatabase('runs');
const start = async (cookie, body = {}) => read(await POST(postJson('/api/runs', body, { cookie })));
const UUID = /^[0-9a-f-]{36}$/;
const hourFromNow = (hours) => new Date(Date.now() + hours * 3600_000).toISOString();

describe.skipIf(!db)('POST /api/runs', () => {
  it('starts a run for the session player in a team', async () => {
    const team = await seedTeam(db.pool);
    const ana = await seedPlayer(db.pool, { teamId: team.id });
    const answer = await start(ana.cookie);
    expect(answer).toEqual({ status: 201, cache: 'no-store', body: { runId: expect.stringMatching(UUID) } });
    const { rows } = await db.pool.query('select player_id, status, finished_at from runs where id = $1', [answer.body.runId]);
    expect(rows[0]).toEqual({ player_id: ana.id, status: 'active', finished_at: null });
  });

  it('answers 401 without a session or with an expired one', async () => {
    expect(await start(null)).toMatchObject({ status: 401, body: { error: 'auth' } });
    expect(await start('dh_session=not-a-token')).toMatchObject({ status: 401, body: { error: 'auth' } });
    const team = await seedTeam(db.pool);
    const ana = await seedPlayer(db.pool, { teamId: team.id });
    await db.pool.query("update sessions set expires_at = now() - interval '1 second'");
    expect(await start(ana.cookie)).toMatchObject({ status: 401, body: { error: 'auth' } });
  });

  it('answers 403 no-team before the player joined a team', async () => {
    const ana = await seedPlayer(db.pool);
    expect(await start(ana.cookie)).toMatchObject({ status: 403, body: { error: 'no-team' } });
  });

  it('answers 403 closed before the game opens and after it closes', async () => {
    const team = await seedTeam(db.pool);
    const ana = await seedPlayer(db.pool, { teamId: team.id });
    await setSettings(db.pool, { opens_at: hourFromNow(1) });
    expect(await start(ana.cookie)).toMatchObject({ status: 403, body: { error: 'closed' } });
    await setSettings(db.pool, { opens_at: hourFromNow(-2), closes_at: hourFromNow(-1) });
    expect(await start(ana.cookie)).toMatchObject({ status: 403, body: { error: 'closed' } });
    await setSettings(db.pool, { closes_at: hourFromNow(1) });
    expect((await start(ana.cookie)).status).toBe(201);
  });

  it('lets an admin dive at any time, with or without a team', async () => {
    const admin = await seedPlayer(db.pool, { name: 'Org Admin', role: 'admin' });
    await setSettings(db.pool, { opens_at: hourFromNow(1) });
    expect((await start(admin.cookie)).status).toBe(201);
  });

  it('refuses a body not sent as JSON', async () => {
    const ana = await seedPlayer(db.pool);
    const request = new Request('http://localhost:3000/api/runs', { method: 'POST', headers: { 'Content-Type': 'text/plain', cookie: ana.cookie }, body: '{}' });
    expect(await read(await POST(request))).toMatchObject({ status: 415, body: { error: 'content-type' } });
    expect(await start(ana.cookie, 'not json')).toMatchObject({ status: 400, body: { error: 'body' } });
  });
});
