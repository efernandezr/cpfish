// GET /api/report.csv (Plan 4 spec 4.6 and 4.7): the organizers' CSV, one row per player. Either
// an admin session (the admin page's Download) or `Authorization: Bearer <ADMIN_KEY>` (a terminal;
// the key is set by Enrique in Vercel and in .env.local, never in git).
//   401 { error: 'auth' }   neither a valid key nor a session
//   403 { error: 'role' }   a session of a player who is not an admin
import { config } from '../shared/config.js';
import { getPool } from './_lib/db.js';
import { NO_STORE, handle, hasAdminKey } from './_lib/http.js';
import { reportRows } from './_lib/boards.js';
import { reportCsv } from './_lib/report.js';
import { requireAdmin } from './_lib/session.js';

export const GET = handle(async (request) => {
  const db = getPool();
  if (!hasAdminKey(request.headers.get('authorization'), process.env.ADMIN_KEY)) await requireAdmin(db, request);
  const csv = reportCsv(await reportRows(db, config.pieces.length), config);
  return new Response(csv, {
    headers: {
      ...NO_STORE,
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${config.report.fileName}"`,
    },
  });
});
