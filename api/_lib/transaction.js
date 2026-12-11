// Shared write helpers for the team functions: one transaction on one client, and the insert of a
// team with a fresh invite code.
import { newInviteCode } from '../../shared/invite-code.js';

// Runs work(client) inside one transaction: commit on return, rollback and rethrow on error.
export async function inTransaction(pool, work) {
  const client = await pool.connect();
  try {
    await client.query('begin');
    const result = await work(client);
    await client.query('commit');
    return result;
  } catch (error) {
    await client.query('rollback').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

// Inserts a team with the given columns and values plus a new invite code, and returns the row of
// `returning`. A code that collides with another team's is drawn again, up to 5 times (a savepoint
// keeps the transaction alive); any other error is thrown as it is.
export async function insertTeamWithCode(client, columns, values, returning) {
  const names = [...columns, 'invite_code'];
  const marks = names.map((_, index) => `$${index + 1}`).join(', ');
  for (let attempt = 1; ; attempt += 1) {
    await client.query('savepoint new_team');
    try {
      const { rows } = await client.query(`insert into teams (${names.join(', ')}) values (${marks}) returning ${returning}`, [...values, newInviteCode()]);
      return rows[0];
    } catch (error) {
      if (error.constraint === 'teams_invite_code_key' && attempt < 5) {
        await client.query('rollback to savepoint new_team');
        continue;
      }
      throw error;
    }
  }
}
