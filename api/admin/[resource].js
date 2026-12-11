// The admin page's calls (Plan 4 spec 4.6 and 4.7), one function for four resources. Every call
// needs an admin session: 401 { error: 'auth' } without a session, 403 { error: 'role' } for a
// player. Writing calls send JSON (DELETE too).
//   /api/admin/teams     GET; POST { name, nickname?, icon, color, captainEmail? } 201 { team }
//                        400 name | nickname | icon | color, 409 name-taken | nickname-taken, 404 captain;
//                        PATCH { id, name?, nickname?, icon?, color?, captainId? } 200 { team },
//                        400 not-member, 404 team; DELETE { id } 204, 400 not-empty, 404 team
//   /api/admin/players   GET ?q=; PATCH { id, name?, email?, teamId?, role?, hidden?, password? } 200 { player },
//                        400 name | email | team | role | hidden | password, 409 email-taken, 404 player | team
//   /api/admin/news      GET; POST { body, published? } 201 { row }, 400 text; PATCH { id, published } 200 { row };
//                        DELETE { id } 204; 404 news
//   /api/admin/settings  GET; PATCH { opensAt?, closesAt?, maxTeamMembers? } 200 { settings }, 400 settings,
//                        400 window (the game would open after it closes, the stored date counting
//                        for the one not sent)
//   /api/admin/questions GET (every question, drafts included, by balloon and position; Plan 4d spec 8);
//                        POST { balloon, body, options, correct, published? } 201 { row }, 400 text,
//                        409 full (the balloon holds config.quiz.maxPerBalloon already); PATCH { id, body?,
//                        options?, correct?, published?, position? } 200 { row }, 400 text; DELETE { id }
//                        204 (its answer events stay, so a dive still running keeps its right answers); 404 question
// Any other resource answers 404 { error: 'resource' }, any other method 405 { error: 'method' }.
// The admin moves players freely: a move ignores the team size cap and the one-team rule, and a
// captain moved out of a team stops being its captain. A new password ends that player's sessions.
import { config } from '../../shared/config.js';
import { normalizeEmail, validEmail, validPassword } from '../../shared/accounts.js';
import { newInviteCode } from '../../shared/invite-code.js';
import { cleanName, validName } from '../../shared/names.js';
import { cleanTeamName, teamNameKey, validColor, validIcon, validNickname, validTeamName } from '../../shared/team-rules.js';
import { getPool } from '../_lib/db.js';
import { HttpError, actionFrom, handle, isUuid, json, noContent, readJson } from '../_lib/http.js';
import { hashPassword } from '../_lib/passwords.js';
import { endPlayerSessions, requireAdmin } from '../_lib/session.js';
import { readSettings } from '../_lib/settings.js';
import { TEAM_JSON } from '../_lib/boards.js';
import { validQuestion } from '../../shared/quiz-rules.js';

const BASE = '/api/admin';
const UNIQUE_VIOLATION = '23505';
const has = (body, key) => Object.hasOwn(body, key);

// Runs work inside one transaction on one client.
async function inTransaction(pool, work) {
  const client = await pool.connect();
  try {
    await client.query('begin');
    const result = await work(client);
    await client.query('commit');
    return result;
  } catch (error) {
    await client.query('rollback').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

// A unique violation on the teams' name or nickname key, or the players' email, as its 409.
function taken(error) {
  if (error.code !== UNIQUE_VIOLATION) return error;
  if (error.constraint?.includes('nickname')) return new HttpError(409, 'nickname-taken');
  if (error.constraint?.includes('email')) return new HttpError(409, 'email-taken');
  return new HttpError(409, 'name-taken');
}

// --- teams ---------------------------------------------------------------------------------------

const TEAM_ROWS = `
  with best as (select player_id, max(score) as best from runs where status = 'finished' group by player_id)
  select t.id, t.name, t.nickname, t.icon, t.color, t.invite_code as "inviteCode", t.made_by_player as "madeByPlayer",
    case when c.id is null then null else json_build_object('id', c.id, 'name', c.name) end as captain,
    count(p.id)::int as members,
    count(b.best) filter (where not p.hidden)::int as finishers,
    coalesce(sum(b.best) filter (where not p.hidden), 0)::int as total
  from teams t
  left join players c on c.id = t.captain_id
  left join players p on p.team_id = t.id
  left join best b on b.player_id = p.id`;

async function oneTeam(db, id) {
  const { rows } = await db.query(`${TEAM_ROWS} where t.id = $1 group by t.id, c.id`, [id]);
  if (rows.length === 0) throw new HttpError(404, 'team');
  return rows[0];
}

// The nickname of a POST or PATCH: null to clear it (missing, null or empty), else a valid one.
function nicknameOf(value) {
  if (value === undefined || value === null || value === '') return null;
  const clean = cleanTeamName(value);
  if (!validNickname(clean, config)) throw new HttpError(400, 'nickname');
  return clean;
}

function teamNameOf(value) {
  const clean = cleanTeamName(value);
  if (!validTeamName(clean, config)) throw new HttpError(400, 'name');
  return clean;
}

// The player becomes captain of teamId: moved into it, and no longer captain anywhere else.
async function makeCaptain(db, teamId, playerId) {
  await db.query('update teams set captain_id = null where captain_id = $1 and id <> $2', [playerId, teamId]);
  await db.query('update players set team_id = $2, team_joined_at = case when team_id is distinct from $2 then now() else team_joined_at end where id = $1', [playerId, teamId]);
  await db.query('update teams set captain_id = $2 where id = $1', [teamId, playerId]);
}

const teams = {
  async GET(db) {
    const { rows } = await db.query(`${TEAM_ROWS} group by t.id, c.id order by lower(coalesce(t.nickname, t.name)), t.id`);
    return json({ rows });
  },
  async POST(db, body) {
    const name = teamNameOf(body.name);
    const nickname = nicknameOf(body.nickname);
    if (!validIcon(body.icon)) throw new HttpError(400, 'icon');
    if (!validColor(body.color, config)) throw new HttpError(400, 'color');
    let captainId = null;
    if (body.captainEmail) {
      const { rows } = await db.query('select id from players where email = $1', [normalizeEmail(body.captainEmail)]);
      if (rows.length === 0) throw new HttpError(404, 'captain');
      captainId = rows[0].id;
    }
    const id = await inTransaction(db, async (client) => {
      // A code that collides with another team's is drawn again (a savepoint keeps the transaction alive).
      for (let attempt = 1; ; attempt += 1) {
        await client.query('savepoint new_team');
        try {
          const { rows } = await client.query(
            'insert into teams (name, name_key, nickname, nickname_key, icon, color, invite_code) values ($1, $2, $3, $4, $5, $6, $7) returning id',
            [name, teamNameKey(name), nickname, nickname ? teamNameKey(nickname) : null, body.icon, body.color, newInviteCode()],
          );
          if (captainId) await makeCaptain(client, rows[0].id, captainId);
          return rows[0].id;
        } catch (error) {
          if (error.constraint === 'teams_invite_code_key' && attempt < 5) {
            await client.query('rollback to savepoint new_team');
            continue;
          }
          throw error instanceof HttpError ? error : taken(error);
        }
      }
    });
    return json({ team: await oneTeam(db, id) }, 201);
  },
  async PATCH(db, body) {
    if (!isUuid(body.id)) throw new HttpError(404, 'team');
    await oneTeam(db, body.id);
    const sets = [];
    const values = [body.id];
    const set = (column, value) => {
      values.push(value);
      sets.push(`${column} = $${values.length}`);
    };
    if (has(body, 'name')) {
      const name = teamNameOf(body.name);
      set('name', name);
      set('name_key', teamNameKey(name));
    }
    if (has(body, 'nickname')) {
      const nickname = nicknameOf(body.nickname);
      set('nickname', nickname);
      set('nickname_key', nickname ? teamNameKey(nickname) : null);
    }
    if (has(body, 'icon')) {
      if (!validIcon(body.icon)) throw new HttpError(400, 'icon');
      set('icon', body.icon);
    }
    if (has(body, 'color')) {
      if (!validColor(body.color, config)) throw new HttpError(400, 'color');
      set('color', body.color);
    }
    // A new captain must be a member at the moment of the write: the membership is a condition of
    // the one update (Plan 4b spec 8), so a player moved out in between is never made captain.
    let guard = '';
    if (has(body, 'captainId')) {
      if (body.captainId !== null && !isUuid(body.captainId)) throw new HttpError(400, 'not-member');
      set('captain_id', body.captainId);
      if (body.captainId !== null) guard = ` and exists (select 1 from players where id = $${values.length} and team_id = $1)`;
    }
    if (sets.length > 0) {
      const { rowCount } = await db.query(`update teams set ${sets.join(', ')} where id = $1${guard}`, values).catch((error) => {
        throw taken(error);
      });
      if (guard && rowCount === 0) throw new HttpError(400, 'not-member');
    }
    return json({ team: await oneTeam(db, body.id) });
  },
  async DELETE(db, body) {
    if (!isUuid(body.id)) throw new HttpError(404, 'team');
    const team = await oneTeam(db, body.id);
    if (team.members > 0) throw new HttpError(400, 'not-empty');
    await db.query('delete from teams where id = $1', [body.id]);
    return noContent();
  },
};

// --- players -------------------------------------------------------------------------------------

const PLAYER_ROWS = `
  select p.id, p.name, p.email, ${TEAM_JSON} as team, p.role, p.hidden,
    count(r.id)::int as runs,
    max(r.score) filter (where r.status = 'finished') as "bestScore",
    max(r.started_at) as "lastDiveAt"
  from players p
  left join teams t on t.id = p.team_id
  left join runs r on r.player_id = p.id`;

async function onePlayer(db, id) {
  const { rows } = await db.query(`${PLAYER_ROWS} where p.id = $1 group by p.id, t.id`, [id]);
  if (rows.length === 0) throw new HttpError(404, 'player');
  return rows[0];
}

const players = {
  // q: part of a name or an email, any case; all players without it.
  async GET(db, _body, request) {
    const q = (new URL(request.url).searchParams.get('q') ?? '').trim().toLowerCase();
    const pattern = `%${q.replace(/[\\%_]/g, (character) => `\\${character}`)}%`;
    const { rows } = await db.query(
      `${PLAYER_ROWS} where lower(p.name) like $1 or p.email like $1 group by p.id, t.id order by lower(p.name), p.id`,
      [pattern],
    );
    return json({ rows });
  },
  async PATCH(db, body) {
    if (!isUuid(body.id)) throw new HttpError(404, 'player');
    const before = await onePlayer(db, body.id);
    const sets = [];
    const values = [body.id];
    const set = (column, value) => {
      values.push(value);
      sets.push(`${column} = $${values.length}`);
    };
    if (has(body, 'name')) {
      const name = cleanName(body.name);
      if (!validName(name, config)) throw new HttpError(400, 'name');
      set('name', name);
    }
    if (has(body, 'email')) {
      const email = normalizeEmail(body.email);
      if (!validEmail(email, config)) throw new HttpError(400, 'email');
      set('email', email);
    }
    let teamChanged = false;
    if (has(body, 'teamId')) {
      if (body.teamId !== null) {
        if (!isUuid(body.teamId)) throw new HttpError(400, 'team');
        const { rows } = await db.query('select 1 from teams where id = $1', [body.teamId]);
        if (rows.length === 0) throw new HttpError(404, 'team');
      }
      teamChanged = (before.team?.id ?? null) !== body.teamId;
      set('team_id', body.teamId);
      if (body.teamId !== null && teamChanged) sets.push('team_joined_at = now()');
    }
    if (has(body, 'role')) {
      if (!['player', 'admin'].includes(body.role)) throw new HttpError(400, 'role');
      set('role', body.role);
    }
    if (has(body, 'hidden')) {
      if (typeof body.hidden !== 'boolean') throw new HttpError(400, 'hidden');
      set('hidden', body.hidden);
    }
    const newPassword = has(body, 'password');
    if (newPassword) {
      if (!validPassword(body.password, config)) throw new HttpError(400, 'password');
      set('password_hash', await hashPassword(body.password));
    }
    await inTransaction(db, async (client) => {
      if (sets.length > 0) {
        await client.query(`update players set ${sets.join(', ')} where id = $1`, values).catch((error) => {
          throw taken(error);
        });
      }
      if (teamChanged) await client.query('update teams set captain_id = null where captain_id = $1 and id is distinct from $2', [body.id, body.teamId]);
      if (newPassword) await endPlayerSessions(client, body.id);
    });
    return json({ player: await onePlayer(db, body.id) });
  },
};

// --- news ----------------------------------------------------------------------------------------

const NEWS_ROW = 'id, body, published, created_at as "createdAt"';

async function oneNews(db, id) {
  const { rows } = Number.isInteger(id) ? await db.query(`select ${NEWS_ROW} from news where id = $1`, [id]) : { rows: [] };
  if (rows.length === 0) throw new HttpError(404, 'news');
  return rows[0];
}

const news = {
  async GET(db) {
    const { rows } = await db.query(`select ${NEWS_ROW} from news order by id desc`);
    return json({ rows });
  },
  async POST(db, body, _request, admin) {
    const text = typeof body.body === 'string' ? body.body.trim() : '';
    if (text.length === 0 || [...text].length > config.news.maxChars) throw new HttpError(400, 'text');
    const published = body.published ?? true;
    if (typeof published !== 'boolean') throw new HttpError(400, 'text');
    const { rows } = await db.query(`insert into news (body, published, author_id) values ($1, $2, $3) returning ${NEWS_ROW}`, [text, published, admin.id]);
    return json({ row: rows[0] }, 201);
  },
  async PATCH(db, body) {
    await oneNews(db, body.id);
    if (typeof body.published !== 'boolean') throw new HttpError(400, 'text');
    const { rows } = await db.query(`update news set published = $2 where id = $1 returning ${NEWS_ROW}`, [body.id, body.published]);
    return json({ row: rows[0] });
  },
  async DELETE(db, body) {
    await oneNews(db, body.id);
    await db.query('delete from news where id = $1', [body.id]);
    return noContent();
  },
};

// --- questions (Plan 4d spec 8) ------------------------------------------------------------------

const QUESTION_ROW = 'id, balloon, body, options, correct, published, position, created_at as "createdAt"';

async function oneQuestion(db, id) {
  const { rows } = Number.isInteger(id) ? await db.query(`select ${QUESTION_ROW} from questions where id = $1`, [id]) : { rows: [] };
  if (rows.length === 0) throw new HttpError(404, 'question');
  return rows[0];
}

const questions = {
  async GET(db) {
    const { rows } = await db.query(`select ${QUESTION_ROW} from questions order by balloon, position, id`);
    return json({ rows });
  },
  // The new question goes last in its balloon; the count and the insert sit in one transaction, so
  // two admins adding at once cannot pass the cap together.
  async POST(db, body, _request, admin) {
    const question = validQuestion(body, config);
    if (!question) throw new HttpError(400, 'text');
    const row = await inTransaction(db, async (client) => {
      await client.query('lock table questions in share row exclusive mode');
      const { rows: counted } = await client.query('select count(*)::int as count, coalesce(max(position), 0)::int as last from questions where balloon = $1', [question.balloon]);
      if (counted[0].count >= config.quiz.maxPerBalloon) throw new HttpError(409, 'full');
      const { rows } = await client.query(
        `insert into questions (balloon, body, options, correct, published, position, author_id) values ($1, $2, $3::jsonb, $4, $5, $6, $7) returning ${QUESTION_ROW}`,
        [question.balloon, question.body, JSON.stringify(question.options), question.correct, question.published, counted[0].last + 1, admin.id],
      );
      return rows[0];
    });
    return json({ row }, 201);
  },
  // The fields sent replace the stored ones and the whole is checked as one question; the balloon
  // never changes (a question belongs to its corner).
  async PATCH(db, body) {
    const before = await oneQuestion(db, body.id);
    const merged = { balloon: before.balloon, body: before.body, options: before.options, correct: before.correct, published: before.published };
    for (const key of ['body', 'options', 'correct', 'published']) if (has(body, key)) merged[key] = body[key];
    const question = validQuestion(merged, config);
    if (!question) throw new HttpError(400, 'text');
    let { position } = before;
    if (has(body, 'position')) {
      if (!Number.isInteger(body.position) || body.position < 0) throw new HttpError(400, 'text');
      position = body.position;
    }
    const { rows } = await db.query(
      `update questions set body = $2, options = $3::jsonb, correct = $4, published = $5, position = $6 where id = $1 returning ${QUESTION_ROW}`,
      [body.id, question.body, JSON.stringify(question.options), question.correct, question.published, position],
    );
    return json({ row: rows[0] });
  },
  async DELETE(db, body) {
    await oneQuestion(db, body.id);
    await db.query('delete from questions where id = $1', [body.id]);
    return noContent();
  },
};

// --- settings ------------------------------------------------------------------------------------

// A date for opens_at or closes_at as stored (ISO), '' to clear it, or 400 settings.
function dateSetting(value) {
  if (value === null || value === '') return '';
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) throw new HttpError(400, 'settings');
  return new Date(value).toISOString();
}

const settings = {
  async GET(db) {
    return json({ settings: await readSettings(db, config) });
  },
  async PATCH(db, body) {
    const changes = [];
    if (has(body, 'opensAt')) changes.push(['opens_at', dateSetting(body.opensAt)]);
    if (has(body, 'closesAt')) changes.push(['closes_at', dateSetting(body.closesAt)]);
    if (has(body, 'maxTeamMembers')) {
      if (!Number.isInteger(body.maxTeamMembers) || body.maxTeamMembers < 1) throw new HttpError(400, 'settings');
      changes.push(['max_team_members', String(body.maxTeamMembers)]);
    }
    // The game opens before it closes: a date not sent keeps its stored value for the check.
    const stored = await readSettings(db, config);
    const sent = new Map(changes);
    const opensAt = sent.has('opens_at') ? sent.get('opens_at') : stored.opensAt;
    const closesAt = sent.has('closes_at') ? sent.get('closes_at') : stored.closesAt;
    if (opensAt && closesAt && Date.parse(opensAt) > Date.parse(closesAt)) throw new HttpError(400, 'window');
    for (const [key, value] of changes) {
      await db.query('insert into settings (key, value) values ($1, $2) on conflict (key) do update set value = excluded.value', [key, value]);
    }
    return json({ settings: await readSettings(db, config) });
  },
};

const RESOURCES = new Map([
  ['teams', teams],
  ['players', players],
  ['news', news],
  ['questions', questions],
  ['settings', settings],
]);

function method(name) {
  return handle(async (request) => {
    const resource = RESOURCES.get(actionFrom(request.url, BASE));
    if (!resource) throw new HttpError(404, 'resource');
    if (!Object.hasOwn(resource, name)) throw new HttpError(405, 'method');
    const db = getPool();
    const admin = await requireAdmin(db, request);
    const body = name === 'GET' ? {} : await readJson(request, config.server.maxBodyBytes);
    return resource[name](db, body, request, admin);
  });
}

export const GET = method('GET');
export const POST = method('POST');
export const PATCH = method('PATCH');
export const DELETE = method('DELETE');
