import { describe, it, expect } from 'vitest';
import { checkHealth } from '../../api/health.js';

const silent = () => {};

describe('checkHealth', () => {
  it('reports the database as up when the query succeeds', async () => {
    const result = await checkHealth(async () => ({ rows: [{ ok: 1 }] }), silent);
    expect(result).toEqual({ status: 200, body: { ok: true, db: 'up' } });
  });

  it('reports the database as down when the query fails', async () => {
    const result = await checkHealth(async () => {
      throw new Error('connect ECONNREFUSED 127.0.0.1:5434');
    }, silent);
    expect(result).toEqual({ status: 503, body: { ok: false, db: 'down' } });
  });

  it('does not leak the error message in the response body', async () => {
    const result = await checkHealth(async () => {
      throw new Error('password authentication failed for user "cpfish"');
    }, silent);
    expect(JSON.stringify(result.body)).not.toContain('password');
  });
});
