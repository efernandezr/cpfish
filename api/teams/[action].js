// The team list and joining a team (Plan 4 spec 4.3 and 4.7), for a player with a session:
//   GET  /api/teams/list              200 { rows: [{ id, name, nickname, icon, color, members, finishers, full }] }
//   POST /api/teams/join  { teamId }  200 { team: { id, name, nickname, icon, color } }
//                                     400 { error: 'in-team' | 'full' }, 404 { error: 'team' }
// The list is in the order of the name shown large (nickname, else the functional name). members
// counts every member (hidden ones too: they hold a place); finishers leaves hidden players out,
// like the boards. full: members at the admin's team size cap (settings, else config). A player
// stays in their team: only the captain or the admin removes them (api/team, api/admin).
import { config } from '../../shared/config.js';
import { getPool } from '../_lib/db.js';
import { HttpError, actionFrom, handle, isUuid, json, readJson } from '../_lib/http.js';
import { requirePlayer } from '../_lib/session.js';
import { readSettings } from '../_lib/settings.js';

const BASE = '/api/teams';

async function list(request) {
  const db = getPool();
  await requirePlayer(db, request);
  const { maxTeamMembers } = await readSettings(db, config);
  const { rows } = await db.query(
    `select t.id, t.name, t.nickname, t.icon, t.color,
       count(p.id)::int as members,
       count(p.id) filter (where not p.hidden and exists (
         select 1 from runs r where r.player_id = p.id and r.status = 'finished'
       ))::int as finishers
     from teams t left join players p on p.team_id = t.id
     group by t.id
     order by lower(coalesce(t.nickname, t.name)), t.id`,
  );
  return json({ rows: rows.map((row) => ({ ...row, full: row.members >= maxTeamMembers })) });
}

async function join(request) {
  const body = await readJson(request, config.server.maxBodyBytes);
  const pool = getPool();
  const player = await requirePlayer(pool, request);
  if (player.teamId) throw new HttpError(400, 'in-team');
  if (!isUuid(body.teamId)) throw new HttpError(404, 'team');
  const { maxTeamMembers } = await readSettings(pool, config);
  const client = await pool.connect();
  try {
    await client.query('begin');
    // The team row locked: two players joining the last place never both get it.
    const { rows } = await client.query('select id, name, nickname, icon, color from teams where id = $1 for update', [body.teamId]);
    if (rows.length === 0) throw new HttpError(404, 'team');
    const { rows: counted } = await client.query('select count(*)::int as members from players where team_id = $1', [body.teamId]);
    if (counted[0].members >= maxTeamMembers) throw new HttpError(400, 'full');
    const { rowCount } = await client.query('update players set team_id = $1 where id = $2 and team_id is null', [body.teamId, player.id]);
    if (rowCount === 0) throw new HttpError(400, 'in-team');
    await client.query('commit');
    return json({ team: rows[0] });
  } catch (error) {
    await client.query('rollback').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export const GET = handle(async (request) => {
  if (actionFrom(request.url, BASE) !== 'list') throw new HttpError(404, 'action');
  return list(request);
});

export const POST = handle(async (request) => {
  if (actionFrom(request.url, BASE) !== 'join') throw new HttpError(404, 'action');
  return join(request);
});
