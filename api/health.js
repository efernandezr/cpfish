import { getPool } from './_lib/db.js';

const DOWN = { status: 503, body: { ok: false, db: 'down' } };

export async function checkHealth(query, log = console.error) {
  try {
    await query('select 1');
    return { status: 200, body: { ok: true, db: 'up' } };
  } catch (error) {
    log('health check failed:', error.message);
    return DOWN;
  }
}

export async function GET() {
  let result;
  try {
    const pool = getPool();
    result = await checkHealth((sql) => pool.query(sql));
  } catch (error) {
    console.error('health check failed:', error.message);
    result = DOWN;
  }
  return Response.json(result.body, {
    status: result.status,
    headers: { 'Cache-Control': 'no-store' },
  });
}
