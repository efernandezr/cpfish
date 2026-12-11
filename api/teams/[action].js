// The team list and joining a team (Plan 4 spec 4.3 and 4.7), for a player with a session:
//   GET  /api/teams/list              200 { rows: [{ id, name, nickname, icon, color, members, finishers, full }] }
//   POST /api/teams/join  { teamId }  200 { team: { id, name, nickname, icon, color } }
//                                     400 { error: 'in-team' | 'full' }, 404 { error: 'team' }
//   POST /api/teams/join  { code }    the same, the team found by its invite code (404 'team' for a bad one)
//   POST /api/teams/create { name, icon, color }
//                                     201 { team: { id, name, nickname, icon, color, inviteCode } }, the creator
//                                     its member and captain; 400 { error: 'in-team' | 'name' | 'icon' | 'color' },
//                                     409 { error: 'name-taken' } (any team's name or nickname key)
//   GET  /api/teams/invite?code=X     no session: 200 { team: { id, name, nickname, icon, color, members, full } },
//                                     404 { error: 'invite' }
// The list is in the order of the name shown large (nickname, else the functional name). members
// counts every member (hidden ones too: they hold a place); finishers leaves hidden players out,
// like the boards. full: members at the admin's team size cap (settings, else config). A player
// stays in their team: only the captain or the admin removes them (api/team, api/admin).
import { config } from '../../shared/config.js';
import { newInviteCode, normalizeInviteCode } from '../../shared/invite-code.js';
import { cleanTeamName, teamNameKey, validColor, validIcon, validTeamName } from '../../shared/team-rules.js';
import { getPool } from '../_lib/db.js';
import { HttpError, actionFrom, handle, isUuid, json, readJson } from '../_lib/http.js';
import { requirePlayer } from '../_lib/session.js';
import { readSettings } from '../_lib/settings.js';

const BASE = '/api/teams';
const UNIQUE_VIOLATION = '23505';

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
  const byCode = body.code !== undefined && body.code !== null;
  const code = byCode ? normalizeInviteCode(body.code) : null;
  if (byCode ? !code : !isUuid(body.teamId)) throw new HttpError(404, 'team');
  const { maxTeamMembers } = await readSettings(pool, config);
  const client = await pool.connect();
  try {
    await client.query('begin');
    // The team row locked: two players joining the last place never both get it, and a join never
    // lands in a team that its last member is leaving (leave locks the same row).
    const { rows } = byCode
      ? await client.query('select id, name, nickname, icon, color from teams where invite_code = $1 for update', [code])
      : await client.query('select id, name, nickname, icon, color from teams where id = $1 for update', [body.teamId]);
    if (rows.length === 0) throw new HttpError(404, 'team');
    const { rows: counted } = await client.query('select count(*)::int as members from players where team_id = $1', [rows[0].id]);
    if (counted[0].members >= maxTeamMembers) throw new HttpError(400, 'full');
    const { rowCount } = await client.query('update players set team_id = $1, team_joined_at = now() where id = $2 and team_id is null', [rows[0].id, player.id]);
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

// A player founds a team: the creator is its first member and its captain. The invite code is
// drawn again when it collides with another team's (a savepoint keeps the transaction alive).
async function create(request) {
  const body = await readJson(request, config.server.maxBodyBytes);
  const pool = getPool();
  const player = await requirePlayer(pool, request);
  if (player.teamId) throw new HttpError(400, 'in-team');
  const name = cleanTeamName(body.name);
  if (!validTeamName(name, config)) throw new HttpError(400, 'name');
  if (!validIcon(body.icon)) throw new HttpError(400, 'icon');
  if (!validColor(body.color, config)) throw new HttpError(400, 'color');
  const key = teamNameKey(name);
  const client = await pool.connect();
  try {
    await client.query('begin');
    // A player row lock keeps one player from founding two teams at once.
    const { rows: me } = await client.query('select team_id from players where id = $1 for update', [player.id]);
    if (me[0]?.team_id) throw new HttpError(400, 'in-team');
    const { rowCount: clash } = await client.query('select 1 from teams where name_key = $1 or nickname_key = $1', [key]);
    if (clash > 0) throw new HttpError(409, 'name-taken');
    let team;
    for (let attempt = 1; !team; attempt += 1) {
      await client.query('savepoint new_team');
      try {
        const { rows } = await client.query(
          `insert into teams (name, name_key, icon, color, invite_code, captain_id, made_by_player)
           values ($1, $2, $3, $4, $5, $6, true) returning id, name, nickname, icon, color, invite_code as "inviteCode"`,
          [name, key, body.icon, body.color, newInviteCode(), player.id],
        );
        team = rows[0];
      } catch (error) {
        if (error.constraint === 'teams_invite_code_key' && attempt < 5) {
          await client.query('rollback to savepoint new_team');
          continue;
        }
        if (error.code === UNIQUE_VIOLATION && error.constraint?.includes('name_key')) throw new HttpError(409, 'name-taken');
        throw error;
      }
    }
    await client.query('update players set team_id = $1, team_joined_at = now() where id = $2', [team.id, player.id]);
    await client.query('commit');
    return json({ team }, 201);
  } catch (error) {
    await client.query('rollback').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

// What an invite link shows before anyone signs in: the team and whether it has room.
async function invite(request) {
  const code = normalizeInviteCode(new URL(request.url).searchParams.get('code'));
  if (!code) throw new HttpError(404, 'invite');
  const db = getPool();
  const { rows } = await db.query(
    `select t.id, t.name, t.nickname, t.icon, t.color, count(p.id)::int as members
     from teams t left join players p on p.team_id = t.id
     where t.invite_code = $1 group by t.id`,
    [code],
  );
  if (rows.length === 0) throw new HttpError(404, 'invite');
  const { maxTeamMembers } = await readSettings(db, config);
  return json({ team: { ...rows[0], full: rows[0].members >= maxTeamMembers } });
}

export const GET = handle(async (request) => {
  const action = actionFrom(request.url, BASE);
  if (action === 'invite') return invite(request);
  if (action !== 'list') throw new HttpError(404, 'action');
  return list(request);
});

export const POST = handle(async (request) => {
  const action = actionFrom(request.url, BASE);
  if (action === 'create') return create(request);
  if (action !== 'join') throw new HttpError(404, 'action');
  return join(request);
});
