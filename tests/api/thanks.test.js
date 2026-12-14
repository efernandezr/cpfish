import { describe, it, expect } from 'vitest';
import { useTestDatabase } from './helpers/db.js';
import { getAs, postJson, read } from './helpers/requests.js';
import { seedPlayer } from './helpers/seed.js';
import { GET, POST } from '../../api/thanks.js';

const db = await useTestDatabase('thanks');
const list = async (query, cookie) => read(await GET(getAs(`/api/thanks${query}`, cookie)));
const send = async (body, cookie) => read(await POST(postJson('/api/thanks', { body }, { cookie })));
const seedNotes = (playerId, count) =>
  db.pool.query("insert into thank_notes (player_id, body) select $1, 'note ' || n from generate_series(1, $2) n", [playerId, count]);

describe.skipIf(!db)('/api/thanks', () => {
  it('answers 401 auth without a session', async () => {
    expect(await list('')).toMatchObject({ status: 401, body: { error: 'auth' } });
    expect(await send('Thanks')).toMatchObject({ status: 401, body: { error: 'auth' } });
  });

  it('stores the cleaned body, lists newest first with the total, never the author, never cached', async () => {
    const ana = await seedPlayer(db.pool, { name: 'Ana Silva' });
    const first = await send('  Thanks\n\nfor the videos  ', ana.cookie);
    expect(first.status).toBe(201);
    expect(first.body.note).toEqual({ id: expect.any(Number), body: 'Thanks for the videos', createdAt: expect.any(String) });
    await send('Second', ana.cookie);
    const bo = await seedPlayer(db.pool, { name: 'Bo Lee' });
    const answer = await list('', bo.cookie);
    expect(answer.status).toBe(200);
    expect(answer.cache).toBe('no-store');
    expect(answer.body.total).toBe(2);
    expect(answer.body.notes.map((note) => note.body)).toEqual(['Second', 'Thanks for the videos']);
    expect(Object.keys(answer.body.notes[0]).sort()).toEqual(['body', 'createdAt', 'id']);
    expect(JSON.stringify(answer.body)).not.toMatch(/player|Ana|ana\./i);
  });

  it('answers 400 text for an empty, whitespace only, too long or non-text body', async () => {
    const ana = await seedPlayer(db.pool, { name: 'Ana Silva' });
    expect((await send('', ana.cookie)).body).toEqual({ error: 'text' });
    expect((await send('   \n ', ana.cookie)).status).toBe(400);
    expect((await send('a'.repeat(201), ana.cookie)).body).toEqual({ error: 'text' });
    expect((await send(42, ana.cookie)).status).toBe(400);
    expect((await send('🌱'.repeat(200), ana.cookie)).status).toBe(201);
  });

  it('answers 429 limit on the sixth note in 24 hours; an older note does not count, a removed one does', async () => {
    const ana = await seedPlayer(db.pool, { name: 'Ana Silva' });
    for (let i = 1; i <= 5; i += 1) expect((await send(`Note ${i}`, ana.cookie)).status).toBe(201);
    expect(await send('Note 6', ana.cookie)).toMatchObject({ status: 429, body: { error: 'limit' } });
    await db.pool.query("update thank_notes set created_at = now() - interval '25 hours' where body = 'Note 1'");
    expect((await send('Note 6', ana.cookie)).status).toBe(201);
    await db.pool.query("update thank_notes set removed_at = now() where body = 'Note 2'");
    expect((await send('Note 7', ana.cookie)).status).toBe(429);
  });

  it('leaves removed notes out of the list and the total', async () => {
    const ana = await seedPlayer(db.pool, { name: 'Ana Silva' });
    await send('Kept', ana.cookie);
    await send('Gone', ana.cookie);
    await db.pool.query("update thank_notes set removed_at = now() where body = 'Gone'");
    const answer = await list('', ana.cookie);
    expect(answer.body.total).toBe(1);
    expect(answer.body.notes.map((note) => note.body)).toEqual(['Kept']);
  });

  it('pages 50 at a time with before, and answers 400 before for a bad value', async () => {
    const ana = await seedPlayer(db.pool, { name: 'Ana Silva' });
    await seedNotes(ana.id, 55);
    const page = await list('', ana.cookie);
    expect(page.body.total).toBe(55);
    expect(page.body.notes).toHaveLength(50);
    const oldest = page.body.notes[49];
    const rest = await list(`?before=${oldest.id}`, ana.cookie);
    expect(rest.body.notes).toHaveLength(5);
    expect(rest.body.notes.every((note) => note.id < oldest.id)).toBe(true);
    expect(rest.body.total).toBe(55);
    expect(await list('?before=abc', ana.cookie)).toMatchObject({ status: 400, body: { error: 'before' } });
    expect((await list('?before=0', ana.cookie)).status).toBe(400);
  });

  it('stores a body with a NUL or other control characters cleaned, not as a 500', async () => {
    const ana = await seedPlayer(db.pool, { name: 'Ana Silva' });
    const answer = await send('Thanks\u0000 team\u0007!', ana.cookie);
    expect(answer.status).toBe(201);
    expect(answer.body.note.body).toBe('Thanks team !');
  });

  it('gives players the time to the minute only', async () => {
    const ana = await seedPlayer(db.pool, { name: 'Ana Silva' });
    const sent = await send('Hello', ana.cookie);
    const listed = await list('', ana.cookie);
    for (const stamp of [sent.body.note.createdAt, listed.body.notes[0].createdAt]) {
      expect(new Date(stamp).getUTCSeconds()).toBe(0);
      expect(new Date(stamp).getUTCMilliseconds()).toBe(0);
    }
  });
});
