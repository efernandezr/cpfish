import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { config } from '../../shared/config.js';
import { useTestDatabase } from './helpers/db.js';
import { get, read } from './helpers/requests.js';
import { email, seedTeam, seedPlayer, seedRun } from './helpers/seed.js';
import { GET } from '../../api/report.csv.js';

const db = await useTestDatabase('report');
// A made-up key for the tests only; the real one lives in Vercel and .env.local.
const KEY = 'test-admin-key';
const report = (authorization) => GET(get('/api/report.csv', authorization ? { Authorization: authorization } : {}));
// Runs that ended (finished or last seen) an hour ago.
const run = (playerId, options) => seedRun(db.pool, playerId, { minutesAgo: 60, ...options });

describe.skipIf(!db)('GET /api/report.csv', () => {
  let savedKey;
  beforeEach(() => {
    savedKey = process.env.ADMIN_KEY;
    process.env.ADMIN_KEY = KEY;
  });
  afterEach(() => {
    if (savedKey === undefined) delete process.env.ADMIN_KEY;
    else process.env.ADMIN_KEY = savedKey;
  });

  it('answers 401 without the key or a session, with a wrong key, and while ADMIN_KEY is unset', async () => {
    for (const authorization of [null, 'Bearer wrong', KEY, `Basic ${KEY}`]) {
      expect(await read(await report(authorization))).toEqual({ status: 401, cache: 'no-store', body: { error: 'auth' } });
    }
    delete process.env.ADMIN_KEY;
    expect((await report(`Bearer ${KEY}`)).status).toBe(401);
  });

  it('downloads with an admin session instead of the key, and answers 403 to a player', async () => {
    const admin = await seedPlayer(db.pool, { name: 'Org Admin', role: 'admin' });
    const ana = await seedPlayer(db.pool, { name: 'Ana Silva' });
    expect((await GET(get('/api/report.csv', { cookie: admin.cookie }))).status).toBe(200);
    expect(await read(await GET(get('/api/report.csv', { cookie: ana.cookie })))).toEqual({ status: 403, cache: 'no-store', body: { error: 'role' } });
  });

  it('downloads one row per player with the spec columns, never cached', async () => {
    const gauchos = await seedTeam(db.pool, { name: 'DM Argentina', nickname: 'Los Gauchos' });
    const drupal = await seedTeam(db.pool, { name: 'Drupal' });
    const ana = await seedPlayer(db.pool, { name: 'Ana Silva', teamId: gauchos.id, session: false });
    await run(ana.id, { status: 'finished', score: 6450, eggs: 2, rings: 18, chainRings: 11, quizCorrect: 3, minutes: 6, videos: 5 });
    await run(ana.id, { status: 'flagged', score: 9999, eggs: 2, rings: 30, chainRings: 29, quizCorrect: 40, minutes: 1, videos: 5 });
    await run(ana.id, { status: 'active', minutes: 2.5, videos: 3 });
    const bo = await seedPlayer(db.pool, { name: 'Bo, "the diver"', local: 'bo', teamId: drupal.id, session: false });
    await run(bo.id, { status: 'active', minutes: 0.5, videos: 1 });
    // Partial dives (2026-12-11): a dive left after two videos is finished, not complete.
    await run(bo.id, { status: 'finished', score: 2100, minutes: 2, videos: 2 });
    await seedPlayer(db.pool, { name: 'Hidden Name', hidden: true, session: false });

    const response = await report(`Bearer ${KEY}`);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('content-type')).toBe('text/csv; charset=utf-8');
    expect(response.headers.get('content-disposition')).toBe(`attachment; filename="${config.report.fileName}"`);
    const bytes = new Uint8Array(await response.arrayBuffer());
    // The UTF-8 byte order mark, then the lines: by team (functional name), players without a team last.
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(new TextDecoder().decode(bytes).split('\r\n')).toEqual([
      'name,email,team,hidden,runs,finished runs,complete runs,flagged runs,best score,videos watched (max 5),eggs found (max 2),rings passed (max 30),chain rings,quiz right answers (max 40),time played (minutes)',
      `Ana Silva,${email('ana.silva')},Los Gauchos (DM Argentina),no,3,1,1,1,6450,5,2,18,11,3,9.5`,
      `"Bo, ""the diver""",${email('bo')},Drupal,no,2,1,0,0,2100,2,0,0,0,0,2.5`,
      `Hidden Name,${email('hidden.name')},,yes,0,0,0,0,,0,0,0,0,0,0.0`,
      '',
    ]);
  });
});
