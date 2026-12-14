// The API tests' database (Plan 3). They run against the local Docker Postgres: DATABASE_URL when
// set, else the Docker URL from .env.example. Every test empties the tables, so the tests use their
// own database next to the local one (cpfish_test beside cpfish, created on first use) and refuse
// any database that is not on this machine. When the server cannot be reached (Docker not
// running), the file is skipped with a notice. Test files take turns through an advisory lock on
// the local database, so two files never empty the tables under each other.
import pg from 'pg';
import { beforeAll, beforeEach, afterAll } from 'vitest';
import { migrate, isLocalDatabaseUrl, LOCAL_DATABASE_URL } from '../../../scripts/db-migrate.js';
import { closePool } from '../../../api/_lib/db.js';

const FILE_LOCK = 20261208;

export function baseDatabaseUrl(env = process.env) {
  return env.DATABASE_URL || LOCAL_DATABASE_URL;
}

// Re-exported under its old name here: other test files import isLocalUrl from this helper.
export const isLocalUrl = isLocalDatabaseUrl;

// The same server and credentials, the database name plus '_test'.
export function testDatabaseUrl(baseUrl) {
  const url = new URL(baseUrl);
  url.pathname = `${url.pathname.replace(/^\//, '') || 'postgres'}_test`;
  return url.toString();
}

// Call once at the top of an API test file: `const db = await useTestDatabase('runs');`, then
// `describe.skipIf(!db)(...)`. Returns { pool } (a pool on the test database) or null when skipped.
// Points DATABASE_URL at the test database, so the functions' getPool() uses it too.
export async function useTestDatabase(name) {
  const baseUrl = baseDatabaseUrl();
  if (!isLocalUrl(baseUrl)) {
    console.warn(`[api tests] ${name}: skipped, DATABASE_URL is not a database on this machine`);
    return null;
  }
  const lock = new pg.Client({ connectionString: baseUrl });
  try {
    await lock.connect();
  } catch (error) {
    const { host } = new URL(baseUrl);
    console.warn(`[api tests] ${name}: skipped, no Postgres at ${host} (${error.code ?? error.message}); start it with pnpm db:up`);
    return null;
  }
  const testUrl = testDatabaseUrl(baseUrl);
  process.env.DATABASE_URL = testUrl;
  const pool = new pg.Pool({ connectionString: testUrl, max: 3 });

  beforeAll(async () => {
    await lock.query('select pg_advisory_lock($1)', [FILE_LOCK]);
    const database = new URL(testUrl).pathname.slice(1);
    const { rowCount } = await lock.query('select 1 from pg_database where datname = $1', [database]);
    if (rowCount === 0) await lock.query(`create database "${database}"`);
    const client = await pool.connect();
    try {
      await migrate(client);
    } finally {
      client.release();
    }
  }, 120_000);

  beforeEach(async () => {
    // Every table the tests write, the news ids from 1 again.
    await pool.query('truncate thank_notes, answer_events, questions, video_events, runs, sessions, news, settings, players, teams restart identity cascade');
  });

  afterAll(async () => {
    await pool.end();
    await closePool();
    await lock.query('select pg_advisory_unlock($1)', [FILE_LOCK]);
    await lock.end();
  });

  return { pool };
}
