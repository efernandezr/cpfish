// The player's own team (Plan 4 spec 4.3 and 4.7): the roster for every member, and the captain's
// three actions. Every call needs a session.
//   GET  /api/team/members              200 { team: { id, name, nickname, icon, color, captainId, inviteCode }, rank, total,
//                                             members: [{ id, name, finished, bestScore, lastDiveAt }] }
//                                       400 { error: 'no-team' }
//   GET  /api/team/comms?rank=N         200 { rank, total, behind, recent: [{ type, name, score?, rank?, at }] }
//                                       400 { error: 'no-team' }   (Plan 4f spec 4.6, the Bridge console's comms line)
//   POST /api/team/remove   { playerId }  204, 403 { error: 'captain' }, 400 { error: 'self' | 'not-member' }
//   POST /api/team/captain  { playerId }  204, 403 { error: 'captain' }, 400 { error: 'not-member' }
//   POST /api/team/leave                204, 400 { error: 'no-team' }: the caller leaves; a leaving captain's place goes to the
//                                       member who joined first, and a player-made team left empty is deleted
//   POST /api/team/nickname { nickname }  200 { team }, 403 { error: 'captain' }, 400 { error: 'nickname' },
//                                         409 { error: 'nickname-taken' }
// The roster lists every member, best score first (members without a finished dive after them);
// lastDiveAt is the start of their latest dive of any kind, null before the first. A removed player
// has no team and picks one again. Admins act on teams from the admin page, not here.
// comms: the team's standing (teamStanding) and its teammates' recent runs for the dive console
// (Plan 4f): every other member who is not hidden, their runs started (still active) or finished in
// the last config.comms.recentMinutes, flagged runs left out, newest first, at most maxRecent. With
// `rank` in the query (the rank the client showed last) and a better rank now, a { type: 'rank' }
// event leads; the server keeps no state for it.
import { config } from '../../shared/config.js';
import { cleanTeamName, teamNameKey, validNickname } from '../../shared/team-rules.js';
import { getPool } from '../_lib/db.js';
import { HttpError, actionFrom, handle, isUuid, json, noContent, readJson } from '../_lib/http.js';
import { requirePlayer } from '../_lib/session.js';
import { inTransaction } from '../_lib/transaction.js';
import { teamRows } from '../_lib/boards.js';
import { rankTeams, teamStanding } from '../_lib/ranking.js';

const BASE = '/api/team';
const UNIQUE_VIOLATION = '23505';

async function members(request) {
  const db = getPool();
  const player = await requirePlayer(db, request);
  if (!player.teamId) throw new HttpError(400, 'no-team');
  const board = rankTeams(await teamRows(db));
  const row = board.find((entry) => entry.id === player.teamId);
  if (!row) throw new HttpError(400, 'no-team');
  const { id, name, nickname, icon, color, captainId, inviteCode } = row;
  const { rank, total } = teamStanding(board, player.teamId);
  const { rows } = await db.query(
    `select p.id, p.name,
       coalesce(bool_or(r.status = 'finished'), false) as finished,
       max(r.score) filter (where r.status = 'finished') as "bestScore",
       max(r.started_at) as "lastDiveAt"
     from players p left join runs r on r.player_id = p.id
     where p.team_id = $1
     group by p.id
     order by "bestScore" desc nulls last, lower(p.name), p.id`,
    [player.teamId],
  );
  return json({ team: { id, name, nickname, icon, color, captainId, inviteCode }, rank, total, members: rows });
}

async function comms(request) {
  const db = getPool();
  const player = await requirePlayer(db, request);
  if (!player.teamId) throw new HttpError(400, 'no-team');
  const board = rankTeams(await teamRows(db));
  if (!board.some((entry) => entry.id === player.teamId)) throw new HttpError(400, 'no-team');
  const { rank, total, behind } = teamStanding(board, player.teamId);
  const { rows } = await db.query(
    `select p.name, r.status, r.score, r.started_at as "startedAt", r.finished_at as "finishedAt"
     from runs r join players p on p.id = r.player_id
     where p.team_id = $1 and p.id <> $2 and not p.hidden and r.status <> 'flagged'
       and coalesce(r.finished_at, r.started_at) > now() - make_interval(mins => $3::int)
     order by coalesce(r.finished_at, r.started_at) desc
     limit $4::int`,
    [player.teamId, player.id, config.comms.recentMinutes, config.comms.maxRecent],
  );
  const recent = rows.map((row) =>
    row.status === 'finished'
      ? { type: 'finished', name: row.name, score: row.score, at: row.finishedAt }
      : { type: 'started', name: row.name, at: row.startedAt },
  );
  const shown = Number(new URL(request.url).searchParams.get('rank'));
  if (rank !== null && Number.isInteger(shown) && shown > rank) recent.unshift({ type: 'rank', rank, at: new Date() });
  return json({ rank, total, behind, recent: recent.slice(0, config.comms.maxRecent) });
}

// The session's player when they captain their team, else 403 { error: 'captain' }.
async function requireCaptain(db, request) {
  const player = await requirePlayer(db, request);
  const { rows } = await db.query('select 1 from teams where id = $1 and captain_id = $2', [player.teamId, player.id]);
  if (!player.teamId || rows.length === 0) throw new HttpError(403, 'captain');
  return player;
}

// remove() and captain() check membership and act in one statement each, so a player who leaves
// for another team between the request's start and the write is never removed from or made
// captain of a team they already left (fix round 1, ruling P4).
async function remove(request) {
  const body = await readJson(request, config.server.maxBodyBytes);
  const db = getPool();
  const captain = await requireCaptain(db, request);
  if (body.playerId === captain.id) throw new HttpError(400, 'self');
  if (!isUuid(body.playerId)) throw new HttpError(400, 'not-member');
  const { rowCount } = await db.query('update players set team_id = null where id = $1 and team_id = $2', [body.playerId, captain.teamId]);
  if (rowCount === 0) throw new HttpError(400, 'not-member');
  return noContent();
}

async function captain(request) {
  const body = await readJson(request, config.server.maxBodyBytes);
  const pool = getPool();
  const current = await requireCaptain(pool, request);
  if (!isUuid(body.playerId)) throw new HttpError(400, 'not-member');
  // The team row is locked first (as leave() does), so a member leaving at the same moment is
  // either already gone when membership is read or waits for this write.
  return inTransaction(pool, async (client) => {
    await client.query('select id from teams where id = $1 for update', [current.teamId]);
    const { rows } = await client.query('select 1 from players where id = $1 and team_id = $2', [body.playerId, current.teamId]);
    if (rows.length === 0) throw new HttpError(400, 'not-member');
    await client.query('update teams set captain_id = $2 where id = $1', [current.teamId, body.playerId]);
    return noContent();
  });
}

// The caller leaves their team in one transaction with the team row locked, so a join never lands
// in a team that is being deleted. The captaincy goes to the earliest joined member left (ties to
// the lower id), or to nobody; a player-made team with no member left is deleted.
async function leave(request) {
  const pool = getPool();
  const player = await requirePlayer(pool, request);
  if (!player.teamId) throw new HttpError(400, 'no-team');
  return inTransaction(pool, async (client) => {
    const { rows } = await client.query('select captain_id as "captainId", made_by_player as "madeByPlayer" from teams where id = $1 for update', [player.teamId]);
    const { rowCount } = await client.query('update players set team_id = null, team_joined_at = null where id = $1 and team_id = $2', [player.id, player.teamId]);
    if (rows.length === 0 || rowCount === 0) throw new HttpError(400, 'no-team');
    const { rows: left } = await client.query('select id from players where team_id = $1 order by team_joined_at asc nulls last, id limit 1', [player.teamId]);
    if (left.length === 0 && rows[0].madeByPlayer) {
      await client.query('delete from teams where id = $1', [player.teamId]);
    } else if (rows[0].captainId === player.id) {
      await client.query('update teams set captain_id = $2 where id = $1', [player.teamId, left[0]?.id ?? null]);
    }
    return noContent();
  });
}

async function nickname(request) {
  const body = await readJson(request, config.server.maxBodyBytes);
  const db = getPool();
  const current = await requireCaptain(db, request);
  const clean = cleanTeamName(body.nickname);
  if (!validNickname(clean, config)) throw new HttpError(400, 'nickname');
  try {
    const { rows } = await db.query(
      'update teams set nickname = $2, nickname_key = $3 where id = $1 returning id, name, nickname, icon, color',
      [current.teamId, clean, teamNameKey(clean)],
    );
    return json({ team: rows[0] });
  } catch (error) {
    if (error.code === UNIQUE_VIOLATION) throw new HttpError(409, 'nickname-taken');
    throw error;
  }
}

const POSTS = new Map([
  ['remove', remove],
  ['captain', captain],
  ['leave', leave],
  ['nickname', nickname],
]);

const GETS = new Map([
  ['members', members],
  ['comms', comms],
]);

export const GET = handle(async (request) => {
  const action = GETS.get(actionFrom(request.url, BASE));
  if (!action) throw new HttpError(404, 'action');
  return action(request);
});

export const POST = handle(async (request) => {
  const action = POSTS.get(actionFrom(request.url, BASE));
  if (!action) throw new HttpError(404, 'action');
  return action(request);
});
