// Sessions (Plan 4 spec 4.2): a random 32-byte token in the HttpOnly cookie dh_session, only its
// SHA-256 hash in the database. The browser's JavaScript never sees the token. Server only.
// db: anything with query(sql, params), the pool or a client.
import { createHash, randomBytes } from 'node:crypto';
import { HttpError } from './http.js';
import { normalizeEmail } from '../../shared/accounts.js';
import { config } from '../../shared/config.js';

export const SESSION_COOKIE = 'dh_session';
const COOKIE_FLAGS = 'Path=/; HttpOnly; Secure; SameSite=Lax';

export function newToken() {
  return randomBytes(32).toString('base64url');
}

export function tokenHash(token) {
  return createHash('sha256').update(token).digest('hex');
}

// The Cookie header as { name: value }; the first of two cookies with one name wins.
export function parseCookies(header) {
  const cookies = {};
  if (typeof header !== 'string') return cookies;
  for (const part of header.split(';').map((piece) => piece.trim())) {
    const equals = part.indexOf('=');
    if (equals < 1) continue;
    const name = part.slice(0, equals).trim();
    if (name in cookies) continue;
    const value = part.slice(equals + 1).trim();
    try {
      cookies[name] = decodeURIComponent(value);
    } catch {
      cookies[name] = value;
    }
  }
  return cookies;
}

export function sessionCookie(token, { accounts }) {
  return `${SESSION_COOKIE}=${token}; Max-Age=${accounts.sessionDays * 86400}; ${COOKIE_FLAGS}`;
}

export function clearedCookie() {
  return `${SESSION_COOKIE}=; Max-Age=0; ${COOKIE_FLAGS}`;
}

export function sessionToken(request) {
  return parseCookies(request.headers.get('cookie'))[SESSION_COOKIE] || null;
}

// The admin emails as a set of normalized emails, the owners first: config.accounts.ownerEmails
// (in the code, so every host has them) and then ADMIN_EMAILS (comma separated, set on each host
// and in .env.local, never in git). Those accounts become admins at register or login.
export function adminEmails(env = process.env, owners = config.accounts.ownerEmails) {
  return new Set([...owners, ...(env.ADMIN_EMAILS ?? '').split(',')].map(normalizeEmail).filter(Boolean));
}

// The organizer's address for a lost password: the first admin email (an owner when the config
// names one), or null (the Log in card then shows the line without a link). Enrique's decision of
// 2026-10-02: an email, not a channel.
export function supportEmail(env = process.env, owners = config.accounts.ownerEmails) {
  return adminEmails(env, owners).values().next().value ?? null;
}

// What the API says about a player: never the password hash.
export function publicPlayer({ id, name, email, role, hidden }) {
  return { id, name, email, role, hidden };
}

// Stores a new session for the player and returns its token (for the cookie only).
export async function createSession(db, playerId, config) {
  const token = newToken();
  await db.query(
    'insert into sessions (token_hash, player_id, expires_at) values ($1, $2, now() + make_interval(days => $3))',
    [tokenHash(token), playerId, config.accounts.sessionDays],
  );
  return token;
}

// The player behind the request's cookie, or null without one or once it expired.
export async function sessionPlayer(db, request) {
  const token = sessionToken(request);
  if (!token) return null;
  const { rows } = await db.query(
    `select p.id, p.email, p.name, p.role, p.hidden, p.team_id as "teamId"
     from sessions s join players p on p.id = s.player_id
     where s.token_hash = $1 and s.expires_at > now()`,
    [tokenHash(token)],
  );
  return rows[0] ?? null;
}

// 401 { error: 'auth' } without a valid session.
export async function requirePlayer(db, request) {
  const player = await sessionPlayer(db, request);
  if (!player) throw new HttpError(401, 'auth');
  return player;
}

// 401 without a session, 403 { error: 'role' } for a player who is not an admin.
export async function requireAdmin(db, request) {
  const player = await requirePlayer(db, request);
  if (player.role !== 'admin') throw new HttpError(403, 'role');
  return player;
}

export async function endSession(db, request) {
  const token = sessionToken(request);
  if (token) await db.query('delete from sessions where token_hash = $1', [tokenHash(token)]);
}

// Every session of one player (a new password from the admin page).
export async function endPlayerSessions(db, playerId) {
  await db.query('delete from sessions where player_id = $1', [playerId]);
}

// About one call in accounts.sessionCleanupEvery deletes the expired sessions (spec 4.8).
export async function cleanSessions(db, config, random = Math.random) {
  if (random() * config.accounts.sessionCleanupEvery >= 1) return false;
  await db.query('delete from sessions where expires_at < now()');
  return true;
}
