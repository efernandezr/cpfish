// Accounts and sessions (Plan 4 spec 4.2 and 4.7), one function for four actions:
//   POST /api/auth/register  { email, password, name }  201 { player } + the session cookie
//                            400 { error: 'email' | 'password' | 'name' }, 409 { error: 'email-taken' }
//   POST /api/auth/login     { email, password }        200 { player } + the session cookie
//                            401 { error: 'credentials' }, after config.accounts.failDelayMs
//   POST /api/auth/logout    {}                         204, the cookie cleared, the session deleted
//   GET  /api/auth/me                                   200 { player, team, settings, news: { latestId }, quiz }
//                            401 { error: 'auth', settings, news, quiz } without a valid session
// player: { id, name, email, role, hidden }. team: { id, name, nickname, icon, color, captainId,
// members, finishers, average, rank, behind } or null (api/_lib/ranking.js, teamStanding).
// settings: { opensAt, closesAt, maxTeamMembers }. support: { email }, the first admin address
// (an owner of config.accounts.ownerEmails) or null, for the Log in card's lost-password link. quiz: the published quiz questions for the
// balloons, [{ id, balloon, body, options }] by balloon and position, never the right answer (Plan
// 4d spec 7: the server checks every answer; the game keeps this copy for an offline title). An
// owner email (config.accounts.ownerEmails) or one in ADMIN_EMAILS becomes an admin at register or login. Any other action answers
// 404 { error: 'action' }.
import { config } from '../../shared/config.js';
import { normalizeEmail, validEmail, validPassword } from '../../shared/accounts.js';
import { cleanName, validName } from '../../shared/names.js';
import { getPool } from '../_lib/db.js';
import { HttpError, actionFrom, handle, json, noContent, readJson } from '../_lib/http.js';
import { dummyHash, hashPassword, verifyPassword } from '../_lib/passwords.js';
import {
  adminEmails,
  cleanSessions,
  clearedCookie,
  createSession,
  endSession,
  publicPlayer,
  sessionCookie,
  sessionPlayer,
  supportEmail,
} from '../_lib/session.js';
import { readSettings } from '../_lib/settings.js';
import { teamRows } from '../_lib/boards.js';
import { rankTeams, teamStanding } from '../_lib/ranking.js';

const BASE = '/api/auth';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function signedIn(db, player, status) {
  const token = await createSession(db, player.id, config);
  return json({ player: publicPlayer(player) }, status, { 'Set-Cookie': sessionCookie(token, config) });
}

async function register(request) {
  const body = await readJson(request, config.server.maxBodyBytes);
  const email = normalizeEmail(body.email);
  if (!validEmail(email, config)) throw new HttpError(400, 'email');
  if (!validPassword(body.password, config)) throw new HttpError(400, 'password');
  const name = cleanName(body.name);
  if (!validName(name, config)) throw new HttpError(400, 'name');
  const role = adminEmails().has(email) ? 'admin' : 'player';
  const db = getPool();
  const { rows } = await db.query(
    `insert into players (email, password_hash, name, role) values ($1, $2, $3, $4)
     on conflict (email) do nothing
     returning id, email, name, role, hidden`,
    [email, await hashPassword(body.password), name, role],
  );
  if (rows.length === 0) throw new HttpError(409, 'email-taken');
  return signedIn(db, rows[0], 201);
}

async function login(request) {
  const body = await readJson(request, config.server.maxBodyBytes);
  const email = normalizeEmail(body.email);
  const db = getPool();
  const { rows } = await db.query('select id, email, name, role, hidden, password_hash from players where email = $1', [email]);
  // An unknown email is checked against a hash no password matches, so it takes as long.
  const password = typeof body.password === 'string' ? body.password : '';
  const matches = await verifyPassword(password, rows[0]?.password_hash ?? (await dummyHash()));
  if (!rows[0] || !matches) {
    await sleep(config.accounts.failDelayMs);
    throw new HttpError(401, 'credentials');
  }
  const player = rows[0];
  if (player.role !== 'admin' && adminEmails().has(email)) {
    await db.query("update players set role = 'admin' where id = $1", [player.id]);
    player.role = 'admin';
  }
  return signedIn(db, player, 200);
}

async function logout(request) {
  await readJson(request, config.server.maxBodyBytes);
  await endSession(getPool(), request);
  return noContent({ 'Set-Cookie': clearedCookie() });
}

// The player's team with its place on the board, or null.
async function teamOf(db, teamId) {
  if (!teamId) return null;
  const min = config.teams.minFinishers;
  const board = rankTeams(await teamRows(db, min), min);
  const row = board.find((candidate) => candidate.id === teamId);
  if (!row) return null;
  const { id, name, nickname, icon, color, captainId } = row;
  return { id, name, nickname, icon, color, captainId, ...teamStanding(board, teamId) };
}

async function me(request) {
  const db = getPool();
  await cleanSessions(db, config);
  const settings = await readSettings(db, config);
  const { rows } = await db.query('select max(id) as "latestId" from news where published');
  const news = { latestId: rows[0].latestId };
  const support = { email: supportEmail() };
  const { rows: quiz } = await db.query('select id, balloon, body, options from questions where published order by balloon, position, id');
  const player = await sessionPlayer(db, request);
  if (!player) return json({ error: 'auth', settings, news, support, quiz }, 401);
  return json({ player: publicPlayer(player), team: await teamOf(db, player.teamId), settings, news, support, quiz });
}

// A Map, so an action named like an object's own property (constructor) finds nothing.
const POSTS = new Map([
  ['register', register],
  ['login', login],
  ['logout', logout],
]);

export const POST = handle(async (request) => {
  const action = POSTS.get(actionFrom(request.url, BASE));
  if (!action) throw new HttpError(404, 'action');
  return action(request);
});

export const GET = handle(async (request) => {
  if (actionFrom(request.url, BASE) !== 'me') throw new HttpError(404, 'action');
  return me(request);
});
