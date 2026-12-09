import pg from 'pg';
import { attachDatabasePool } from '@vercel/functions';

let pool;

// One pool per function instance. attachDatabasePool lets Vercel close idle
// connections cleanly when an instance is suspended.
export function getPool() {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error('DATABASE_URL is not set');
    pool = new pg.Pool({ connectionString, max: 5 });
    attachDatabasePool(pool);
  }
  return pool;
}

// Ends the pool (the API tests call it after their last test); the next getPool() opens a new one.
export async function closePool() {
  if (!pool) return;
  const ending = pool;
  pool = undefined;
  await ending.end();
}
