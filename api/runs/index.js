// POST /api/runs: start a run (Plan 4 spec 4.7). The player comes from the session cookie; the
// body is {}.
//   201 { runId }
//   401 { error: 'auth' }      no valid session
//   403 { error: 'no-team' }   the player has not joined a team yet
//   403 { error: 'closed' }    outside the open window of the admin's settings
// Admins dive at any time, with or without a team.
import { config } from '../../shared/config.js';
import { windowState } from '../../shared/game-window.js';
import { getPool } from '../_lib/db.js';
import { HttpError, handle, json, readJson } from '../_lib/http.js';
import { requirePlayer } from '../_lib/session.js';
import { readSettings } from '../_lib/settings.js';

export const POST = handle(async (request) => {
  await readJson(request, config.server.maxBodyBytes);
  const db = getPool();
  const player = await requirePlayer(db, request);
  if (player.role !== 'admin') {
    if (!player.teamId) throw new HttpError(403, 'no-team');
    if (windowState(await readSettings(db, config)) !== 'open') throw new HttpError(403, 'closed');
  }
  const { rows } = await db.query('insert into runs (player_id) values ($1) returning id', [player.id]);
  return json({ runId: rows[0].id }, 201);
});
