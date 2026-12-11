// Rows for the API tests (Plan 4): teams, players with a session, runs, written straight into the
// tables so every case sets exactly what it needs. The emails are built from the allowed domain
// in the config, so no address is typed in a test.
import { config } from '../../../shared/config.js';
import { hashPassword } from '../../../api/_lib/passwords.js';
import { createSession, SESSION_COOKIE } from '../../../api/_lib/session.js';
import { teamNameKey } from '../../../shared/team-rules.js';
import { newInviteCode } from '../../../shared/invite-code.js';

export const TEST_PASSWORD = 'test-password-1';
export const email = (local) => `${local}@${config.accounts.allowedDomains[0]}`;
// One hash for every seeded player: scrypt takes a while, and the tests only log in with this one.
let testHash;
const passwordHash = async () => (testHash ??= await hashPassword(TEST_PASSWORD));
const localOf = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '');

// A team row: { id, name, nickname, icon, color, captainId, inviteCode, madeByPlayer }.
export async function seedTeam(db, { name = 'DM Argentina', nickname = null, icon = 'compass', color = config.teams.colors[4], captainId = null, madeByPlayer = false } = {}) {
  const { rows } = await db.query(
    `insert into teams (name, name_key, nickname, nickname_key, icon, color, captain_id, invite_code, made_by_player)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     returning id, name, nickname, icon, color, captain_id as "captainId", invite_code as "inviteCode", made_by_player as "madeByPlayer"`,
    [name, teamNameKey(name), nickname, nickname ? teamNameKey(nickname) : null, icon, color, captainId, newInviteCode(), madeByPlayer],
  );
  return rows[0];
}

// A player with the test password and, unless session is false, a session: { id, email, cookie }.
// cookie is the Cookie header value for a request as this player.
export async function seedPlayer(db, { name = 'Ana Silva', local = localOf(name), teamId = null, role = 'player', hidden = false, session = true } = {}) {
  const { rows } = await db.query(
    `insert into players (email, password_hash, name, role, team_id, hidden, team_joined_at) values ($1, $2, $3, $4, $5, $6, case when $5::uuid is null then null else now() end) returning id, email`,
    [email(local), await passwordHash(), name, role, teamId, hidden],
  );
  const player = rows[0];
  const cookie = session ? `${SESSION_COOKIE}=${await createSession(db, player.id, config)}` : null;
  return { ...player, cookie };
}

export async function setCaptain(db, teamId, playerId) {
  await db.query('update teams set captain_id = $2 where id = $1', [teamId, playerId]);
}

// A run of the player: status 'active', 'finished' or 'flagged', finished minutesAgo minutes ago
// after `minutes` of play (an active run was last seen then), with `videos` video events, and the
// eggs, rings, chain rings and right quiz answers it counted.
export async function seedRun(db, playerId, { status = 'finished', score = null, eggs = 0, rings = 0, chainRings = 0, quizCorrect = 0, minutesAgo = 10, minutes = 5, videos = 0 } = {}) {
  const { rows } = await db.query(
    `insert into runs (player_id, status, score, eggs, rings, chain_rings, quiz_correct, started_at, last_seen_at, finished_at)
     values ($1, $2::text, $3, $4, $7, $8, $9, now() - make_interval(secs => ($5::float8 + $6::float8) * 60), now() - make_interval(secs => $5::float8 * 60),
             case when $2::text = 'active' then null else now() - make_interval(secs => $5::float8 * 60) end)
     returning id`,
    [playerId, status, score, eggs, minutesAgo, minutes, rings, chainRings, quizCorrect],
  );
  for (let piece = 1; piece <= videos; piece += 1) await db.query('insert into video_events (run_id, piece) values ($1, $2)', [rows[0].id, piece]);
  return rows[0].id;
}

// A quiz question (Plan 4d): returns its id. options: exactly four strings; correct: 0 to 3.
export async function seedQuestion(db, { balloon = 1, body = 'Where is Syngenta\'s head office?', options = ['Zurich', 'Basel', 'Geneva', 'Bern'], correct = 1, published = true, position = 0 } = {}) {
  const { rows } = await db.query('insert into questions (balloon, body, options, correct, published, position) values ($1, $2, $3::jsonb, $4, $5, $6) returning id', [
    balloon,
    body,
    JSON.stringify(options),
    correct,
    published,
    position,
  ]);
  return rows[0].id;
}

export async function setSettings(db, values) {
  for (const [key, value] of Object.entries(values)) {
    await db.query('insert into settings (key, value) values ($1, $2) on conflict (key) do update set value = excluded.value', [key, value]);
  }
}
