// Applies the numbered SQL files in db/migrations/ in name order, each once, each inside its own
// transaction, and records them in schema_migrations (Plan 3 note, section 5). Idempotent: a second
// run applies nothing. Run with `pnpm db:migrate`; Vercel runs it before every build (vercel.json).
//
// Connection: DATABASE_URL_UNPOOLED when set (Neon's direct connection; its pooled one runs
// PgBouncer in transaction mode, where the session lock below would not hold), else DATABASE_URL,
// else the local Docker database from .env.example.
import pg from 'pg';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const LOCAL_DATABASE_URL = 'postgres://cpfish:cpfish@localhost:5434/cpfish';
export const MIGRATIONS_DIR = fileURLToPath(new URL('../db/migrations/', import.meta.url));
// Any fixed number: two migrators (two builds, or two test files) wait for each other on it.
const LOCK_ID = 20261207;
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

export function migrationUrl(env = process.env) {
  return env.DATABASE_URL_UNPOOLED || env.DATABASE_URL || LOCAL_DATABASE_URL;
}

// Whether url is a database on this machine. A url that does not parse is not local either.
export function isLocalDatabaseUrl(url) {
  try {
    return LOCAL_HOSTS.has(new URL(url).hostname);
  } catch {
    return false;
  }
}

// The repo has no git remote, so a preview deployment comes only from a plain `vercel deploy`,
// which would otherwise migrate whatever database the Preview environment points at.
export function skipsMigrations(env = process.env) {
  return env.VERCEL_ENV === 'preview';
}

// client: a connected pg.Client (or a pool client). Returns the file names applied this time.
export async function migrate(client, { dir = MIGRATIONS_DIR, log = () => {} } = {}) {
  await client.query('select pg_advisory_lock($1)', [LOCK_ID]);
  try {
    await client.query(
      'create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())',
    );
    const files = (await readdir(dir)).filter((file) => /^\d+_[\w-]+\.sql$/.test(file)).sort();
    const { rows } = await client.query('select name from schema_migrations');
    const done = new Set(rows.map((row) => row.name));
    const applied = [];
    for (const file of files) {
      if (done.has(file)) continue;
      const sql = await readFile(path.join(dir, file), 'utf8');
      await client.query('begin');
      try {
        await client.query(sql);
        await client.query('insert into schema_migrations (name) values ($1)', [file]);
        await client.query('commit');
      } catch (error) {
        await client.query('rollback');
        throw new Error(`${file}: ${error.message}`);
      }
      applied.push(file);
      log(`applied ${file}`);
    }
    return applied;
  } finally {
    await client.query('select pg_advisory_unlock($1)', [LOCK_ID]);
  }
}

async function main() {
  if (skipsMigrations()) {
    console.log('migrations: skipped on a preview deployment');
    return;
  }
  const client = new pg.Client({ connectionString: migrationUrl() });
  await client.connect();
  try {
    const applied = await migrate(client, { log: (line) => console.log(line) });
    console.log(applied.length === 0 ? 'migrations: up to date' : `migrations: ${applied.length} applied`);
  } finally {
    await client.end();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch((error) => {
    // A refused connection is an AggregateError with an empty message and a code.
    console.error('migrations failed:', error.message || error.code || String(error));
    process.exitCode = 1;
  });
}
