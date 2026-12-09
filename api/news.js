// GET /api/news (Plan 4 spec 4.5 and 4.7): the latest config.news.show published news, newest
// first, for the News drawer. No session needed.
//   200 { rows: [{ id, body, publishedAt }] }
import { config } from '../shared/config.js';
import { getPool } from './_lib/db.js';
import { handle, json } from './_lib/http.js';

export const GET = handle(async () => {
  const { rows } = await getPool().query(
    'select id, body, created_at as "publishedAt" from news where published order by id desc limit $1',
    [config.news.show],
  );
  return json({ rows });
});
