// The full stack on this Mac (Plan 3): the game and the four functions on one origin,
// http://localhost:3000, against the local Docker Postgres. `vercel dev` reads only `.env` (which
// `vercel deploy` would upload) and the project's Development variables (none), so this loads
// `.env.local` (never uploaded, never committed) into the environment first: ADMIN_KEY, and
// DATABASE_URL when it is there. Without one, DATABASE_URL is the Docker URL from .env.example.
// Run `pnpm db:up` and `pnpm db:migrate` first. An optional first argument picks another port
// (`node scripts/dev-full.js 3001`) for a second checkout beside the main one.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { LOCAL_DATABASE_URL, isLocalDatabaseUrl } from './db-migrate.js';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');
process.env.DATABASE_URL ??= LOCAL_DATABASE_URL;

// If .env.local ever holds a production URL, this stops the local game from running against it.
if (!isLocalDatabaseUrl(process.env.DATABASE_URL)) {
  console.error('dev:full refuses to start: DATABASE_URL is not a database on this machine');
  process.exit(1);
}

const port = process.argv[2] ?? '3000';
const child = spawn('vercel', ['dev', '--listen', port], { stdio: 'inherit', env: process.env });
child.on('exit', (code) => process.exit(code ?? 0));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
