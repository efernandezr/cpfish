import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import {
  SESSION_COOKIE,
  newToken,
  tokenHash,
  parseCookies,
  sessionCookie,
  clearedCookie,
  sessionToken,
  adminEmails,
  supportEmail,
  publicPlayer,
  cleanSessions,
} from '../../api/_lib/session.js';

describe('session tokens and cookies', () => {
  it('makes a fresh 32-byte token each time and stores only its SHA-256 hash', () => {
    const token = newToken();
    expect(Buffer.from(token, 'base64url')).toHaveLength(32);
    expect(newToken()).not.toBe(token);
    expect(tokenHash(token)).toMatch(/^[0-9a-f]{64}$/);
    expect(tokenHash(token)).toBe(tokenHash(token));
    expect(tokenHash(token)).not.toContain(token);
  });

  it('reads cookies from the header, the first one of a name winning', () => {
    expect(parseCookies('a=1; dh_session=abc%3D; b = 2')).toEqual({ a: '1', dh_session: 'abc=', b: '2' });
    expect(parseCookies('x=1; x=2').x).toBe('1');
    expect(parseCookies('broken; =nameless; y=%E0')).toEqual({ y: '%E0' });
    expect(parseCookies(null)).toEqual({});
  });

  it('sets an HttpOnly, Secure, SameSite=Lax cookie for 90 days, and clears it', () => {
    expect(sessionCookie('tok', config)).toBe(`${SESSION_COOKIE}=tok; Max-Age=${90 * 86400}; Path=/; HttpOnly; Secure; SameSite=Lax`);
    expect(clearedCookie()).toBe(`${SESSION_COOKIE}=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax`);
  });

  it('finds the session token in a request', () => {
    const request = (cookie) => new Request('http://localhost/api/auth/me', { headers: cookie ? { cookie } : {} });
    expect(sessionToken(request('other=1; dh_session=tok'))).toBe('tok');
    expect(sessionToken(request('dh_session='))).toBeNull();
    expect(sessionToken(request(null))).toBeNull();
  });

  it('reads ADMIN_EMAILS as a set of normalized emails', () => {
    const domain = config.accounts.allowedDomains[0];
    expect(adminEmails({ ADMIN_EMAILS: ` Boss@${domain}, ,second@${domain}` }, [])).toEqual(new Set([`boss@${domain}`, `second@${domain}`]));
    expect(adminEmails({}, [])).toEqual(new Set());
  });

  it('puts the owners first, before ADMIN_EMAILS, without duplicates', () => {
    const domain = config.accounts.allowedDomains[0];
    const owners = [` Owner@${domain} `];
    expect([...adminEmails({ ADMIN_EMAILS: `boss@${domain},OWNER@${domain}` }, owners)]).toEqual([`owner@${domain}`, `boss@${domain}`]);
    expect(adminEmails({}, owners)).toEqual(new Set([`owner@${domain}`]));
  });

  it('makes the owners in the config admins with no ADMIN_EMAILS set', () => {
    expect(config.accounts.ownerEmails.length).toBeGreaterThan(0);
    for (const owner of config.accounts.ownerEmails) expect(adminEmails({}).has(owner)).toBe(true);
  });

  it('gives the first admin address for the lost-password line, or null without one', () => {
    const domain = config.accounts.allowedDomains[0];
    expect(supportEmail({ ADMIN_EMAILS: ` Boss@${domain}, ,second@${domain}` }, [])).toBe(`boss@${domain}`);
    expect(supportEmail({ ADMIN_EMAILS: `boss@${domain}` }, [`owner@${domain}`])).toBe(`owner@${domain}`);
    expect(supportEmail({}, [])).toBeNull();
  });

  it('never shows the password hash of a player', () => {
    const row = { id: 'p1', name: 'Ana Silva', email: 'a@x', role: 'player', hidden: false, password_hash: 'scrypt$a$b', teamId: null };
    expect(publicPlayer(row)).toEqual({ id: 'p1', name: 'Ana Silva', email: 'a@x', role: 'player', hidden: false });
  });

  it('cleans expired sessions on about one call in a hundred', async () => {
    const queries = [];
    const db = { query: async (sql) => queries.push(sql) };
    expect(await cleanSessions(db, config, () => 0.5)).toBe(false);
    expect(await cleanSessions(db, config, () => 0.009)).toBe(true);
    expect(queries).toEqual(['delete from sessions where expires_at < now()']);
  });
});
