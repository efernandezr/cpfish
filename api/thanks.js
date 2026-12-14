// The thank-you board (spec 2026-12-14). Both calls need a session; every answer is uncached.
//   GET  /api/thanks?before=<id>  200 { notes: [{ id, body, createdAt }], total }
//                                 newest first, config.thanks.pageSize a page, the notes below `before`
//                                 when it is given; removed notes are left out of the list and the total;
//                                 never the author; createdAt is cut to the minute. 400 { error: 'before' } unless `before` is a positive integer.
//   POST /api/thanks { body }     201 { note: { id, body, createdAt } }; 400 { error: 'text' } unless the
//                                 cleaned body is 1 to config.thanks.maxChars characters; 429 { error: 'limit' }
//                                 at config.thanks.perDay notes in 24 hours (removed notes still count).
import { config } from '../shared/config.js';
import { cleanThanks, validThanks } from '../shared/thanks-rules.js';
import { getPool } from './_lib/db.js';
import { HttpError, handle, json, readJson } from './_lib/http.js';
import { requirePlayer } from './_lib/session.js';

export const GET = handle(async (request) => {
  const db = getPool();
  await requirePlayer(db, request);
  const raw = new URL(request.url).searchParams.get('before');
  let before = null;
  if (raw !== null) {
    if (!/^[1-9]\d{0,9}$/.test(raw) || Number(raw) > 2147483647) throw new HttpError(400, 'before');
    before = Number(raw);
  }
  const { rows } = await db.query(
    `select id, body, date_trunc('minute', created_at) as "createdAt" from thank_notes
     where removed_at is null and ($1::int is null or id < $1)
     order by id desc limit $2`,
    [before, config.thanks.pageSize],
  );
  const { rows: [{ total }] } = await db.query('select count(*)::int as total from thank_notes where removed_at is null');
  return json({ notes: rows, total });
});

export const POST = handle(async (request) => {
  const db = getPool();
  const player = await requirePlayer(db, request);
  const { body } = await readJson(request, config.server.maxBodyBytes);
  if (typeof body !== 'string' || !validThanks(body, config.thanks.maxChars)) throw new HttpError(400, 'text');
  const { rows } = await db.query(
    `insert into thank_notes (player_id, body)
     select $1, $2
     where (select count(*) from thank_notes where player_id = $1 and created_at > now() - interval '24 hours') < $3
     returning id, body, date_trunc('minute', created_at) as "createdAt"`,
    [player.id, cleanThanks(body), config.thanks.perDay],
  );
  if (rows.length === 0) throw new HttpError(429, 'limit');
  return json({ note: rows[0] }, 201);
});
