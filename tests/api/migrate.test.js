import { describe, it, expect } from 'vitest';
import { mkdtemp, copyFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { email } from './helpers/seed.js';
import { useTestDatabase, testDatabaseUrl, isLocalUrl } from './helpers/db.js';
import { migrate, migrationUrl, isLocalDatabaseUrl, skipsMigrations, LOCAL_DATABASE_URL, MIGRATIONS_DIR } from '../../scripts/db-migrate.js';

const db = await useTestDatabase('migrate');

describe('migration settings', () => {
  it('prefers the direct connection, then DATABASE_URL, then the local Docker database', () => {
    expect(migrationUrl({ DATABASE_URL_UNPOOLED: 'postgres://direct', DATABASE_URL: 'postgres://pooled' })).toBe('postgres://direct');
    expect(migrationUrl({ DATABASE_URL: 'postgres://pooled' })).toBe('postgres://pooled');
    expect(migrationUrl({})).toBe(LOCAL_DATABASE_URL);
    expect(LOCAL_DATABASE_URL).toBe('postgres://cpfish:cpfish@localhost:5434/cpfish');
  });

  it('runs the API tests in a database of their own, on this machine only', () => {
    expect(testDatabaseUrl(LOCAL_DATABASE_URL)).toBe('postgres://cpfish:cpfish@localhost:5434/cpfish_test');
    expect(isLocalUrl(LOCAL_DATABASE_URL)).toBe(true);
    expect(isLocalUrl('postgres://user:secret@ep-example.eu-central-1.aws.neon.tech/neondb')).toBe(false);
  });

  it('refuses to run the local full stack against a database that is not on this machine', () => {
    expect(isLocalDatabaseUrl(LOCAL_DATABASE_URL)).toBe(true);
    expect(isLocalDatabaseUrl('postgres://x@127.0.0.1/db')).toBe(true);
    expect(isLocalDatabaseUrl('postgres://user:secret@ep-example.neon.tech/db')).toBe(false);
    expect(isLocalDatabaseUrl('not a url')).toBe(false);
  });

  it('skips migrations on a preview deployment, never on production or locally', () => {
    expect(skipsMigrations({ VERCEL_ENV: 'preview' })).toBe(true);
    expect(skipsMigrations({ VERCEL_ENV: 'production' })).toBe(false);
    expect(skipsMigrations({})).toBe(false);
  });
});

describe.skipIf(!db)('db/migrations', () => {
  it('applies to an empty database, and a second run applies nothing', async () => {
    const client = await db.pool.connect();
    try {
      await client.query('drop schema public cascade');
      await client.query('create schema public');
      expect(await migrate(client)).toEqual(['001_init.sql', '002_accounts_teams.sql', '003_rings.sql', '004_quiz.sql', '005_quiz_answers_outlive_questions.sql', '006_team_invites.sql', '007_thank_notes.sql']);
      expect(await migrate(client)).toEqual([]);
      const { rows } = await client.query('select name from schema_migrations order by name');
      expect(rows.map((row) => row.name)).toEqual(['001_init.sql', '002_accounts_teams.sql', '003_rings.sql', '004_quiz.sql', '005_quiz_answers_outlive_questions.sql', '006_team_invites.sql', '007_thank_notes.sql']);
    } finally {
      client.release();
    }
  });

  it('creates players, teams and sessions with their keys and checks (Plan 4)', async () => {
    const insertTeam = (name, nickname) =>
      db.pool.query("insert into teams (name, name_key, nickname, nickname_key, icon, invite_code) values ($1, lower($1), $2, lower($2), 'anchor', $3) returning *", [name, nickname, `CODE${name.length}${nickname?.length ?? 0}X`]);
    const { rows: [team] } = await insertTeam('DM Argentina', 'Los Gauchos');
    expect(team).toMatchObject({ color: '#00a0be', captain_id: null });
    await expect(insertTeam('dm argentina', null)).rejects.toThrow(/duplicate key/);
    await expect(insertTeam('Other Team', 'LOS GAUCHOS')).rejects.toThrow(/duplicate key/);
    const insertPlayer = (address, teamId = null) =>
      db.pool.query("insert into players (email, password_hash, name, team_id) values ($1, 'scrypt$x$y', 'Ana Silva', $2) returning *", [address, teamId]);
    const { rows: [player] } = await insertPlayer(email('ana'), team.id);
    expect(player).toMatchObject({ role: 'player', hidden: false, team_id: team.id });
    await expect(insertPlayer(email('ana'))).rejects.toThrow(/duplicate key/);
    await expect(db.pool.query("update players set role = 'boss' where id = $1", [player.id])).rejects.toThrow(/check constraint/);
    await expect(db.pool.query("update players set team_id = '00000000-0000-4000-8000-000000000000' where id = $1", [player.id])).rejects.toThrow(/foreign key/);
    await db.pool.query('update teams set captain_id = $2 where id = $1', [team.id, player.id]);
    await db.pool.query("insert into sessions (token_hash, player_id, expires_at) values ('h', $1, now() + interval '1 day')", [player.id]);
    const { rows: [news] } = await db.pool.query("insert into news (body, author_id) values ('Hello', $1) returning *", [player.id]);
    expect(news).toMatchObject({ id: 1, published: true });
    await db.pool.query("insert into settings (key, value) values ('max_team_members', '12')");
  });

  it('adds the ring counts to a database at 002 and keeps its players and runs (Plan 4b, 003)', async () => {
    const client = await db.pool.connect();
    const before = await mkdtemp(path.join(tmpdir(), 'deep-harvest-002-'));
    try {
      await client.query('drop schema public cascade');
      await client.query('create schema public');
      for (const file of ['001_init.sql', '002_accounts_teams.sql']) await copyFile(path.join(MIGRATIONS_DIR, file), path.join(before, file));
      expect(await migrate(client, { dir: before })).toEqual(['001_init.sql', '002_accounts_teams.sql']);
      const { rows: [player] } = await client.query("insert into players (email, password_hash, name) values ($1, 'scrypt$x$y', 'Ana') returning id", [email('ana')]);
      await client.query("insert into runs (player_id, status, score, eggs) values ($1, 'finished', 6450, 2)", [player.id]);
      expect(await migrate(client)).toEqual(['003_rings.sql', '004_quiz.sql', '005_quiz_answers_outlive_questions.sql', '006_team_invites.sql', '007_thank_notes.sql']);
      const { rows } = await client.query('select p.name, r.score, r.eggs, r.rings, r.chain_rings, r.quiz_correct from runs r join players p on p.id = r.player_id');
      expect(rows).toEqual([{ name: 'Ana', score: 6450, eggs: 2, rings: 0, chain_rings: 0, quiz_correct: 0 }]);
    } finally {
      client.release();
      await rm(before, { recursive: true, force: true });
    }
  });

  it('adds the quiz tables to a database at 003 and keeps its runs (Plan 4d, 004)', async () => {
    const client = await db.pool.connect();
    const before = await mkdtemp(path.join(tmpdir(), 'deep-harvest-003-'));
    try {
      await client.query('drop schema public cascade');
      await client.query('create schema public');
      for (const file of ['001_init.sql', '002_accounts_teams.sql', '003_rings.sql']) await copyFile(path.join(MIGRATIONS_DIR, file), path.join(before, file));
      expect(await migrate(client, { dir: before })).toEqual(['001_init.sql', '002_accounts_teams.sql', '003_rings.sql']);
      const { rows: [player] } = await client.query("insert into players (email, password_hash, name) values ($1, 'scrypt$x$y', 'Ana') returning id", [email('ana')]);
      await client.query("insert into runs (player_id, status, score, rings, chain_rings) values ($1, 'finished', 6450, 12, 5)", [player.id]);
      expect(await migrate(client)).toEqual(['004_quiz.sql', '005_quiz_answers_outlive_questions.sql', '006_team_invites.sql', '007_thank_notes.sql']);
      const { rows } = await client.query('select score, rings, chain_rings, quiz_correct from runs');
      expect(rows).toEqual([{ score: 6450, rings: 12, chain_rings: 5, quiz_correct: 0 }]);
      // The new tables and their checks: a balloon 1 to 4, the right option 0 to 3, one answer per run and question.
      const { rows: [question] } = await client.query(`insert into questions (balloon, body, options, correct) values (2, 'Q', '["a","b","c","d"]'::jsonb, 1) returning *`);
      expect(question).toMatchObject({ id: 1, balloon: 2, options: ['a', 'b', 'c', 'd'], correct: 1, published: true, position: 0 });
      await expect(client.query(`insert into questions (balloon, body, options, correct) values (5, 'Q', '[]'::jsonb, 1)`)).rejects.toThrow(/check constraint/);
      await expect(client.query(`insert into questions (balloon, body, options, correct) values (1, 'Q', '[]'::jsonb, 4)`)).rejects.toThrow(/check constraint/);
      const { rows: [run] } = await client.query('select id from runs');
      await client.query('insert into answer_events (run_id, question_id, choice, correct) values ($1, $2, 1, true)', [run.id, question.id]);
      await expect(client.query('insert into answer_events (run_id, question_id, choice, correct) values ($1, $2, 2, false)', [run.id, question.id])).rejects.toThrow(/duplicate key/);
      // Deleting a question leaves its answer event: the run keeps its count and its proof of a right answer.
      await client.query('delete from questions where id = $1', [question.id]);
      expect((await client.query('select count(*)::int as count from answer_events')).rows[0].count).toBe(1);
    } finally {
      client.release();
      await rm(before, { recursive: true, force: true });
    }
  });

  it('006 gives every existing team a distinct code and marks it admin-made', async () => {
    const client = await db.pool.connect();
    try {
      await client.query('drop schema public cascade');
      await client.query('create schema public');
      const before = await mkdtemp(path.join(tmpdir(), 'cpfish-migrations-'));
      for (const file of ['001_init.sql', '002_accounts_teams.sql', '003_rings.sql', '004_quiz.sql', '005_quiz_answers_outlive_questions.sql']) await copyFile(path.join(MIGRATIONS_DIR, file), path.join(before, file));
      try {
        await migrate(client, { dir: before });
        for (const name of ['Alpha', 'Bravo', 'Charlie']) {
          await client.query("insert into teams (name, name_key, icon, color) values ($1, lower($1), 'compass', '#ab2e78')", [name]);
        }
        const { rows: [ana] } = await client.query("insert into players (email, password_hash, name, team_id) select $1, 'scrypt$x$y', 'Ana', id from teams limit 1 returning created_at", [email('ana')]);
        await client.query("insert into players (email, password_hash, name) values ($1, 'scrypt$x$y', 'Solo')", [email('solo')]);
        expect(await migrate(client)).toEqual(['006_team_invites.sql', '007_thank_notes.sql']);
        const { rows } = await client.query('select invite_code, made_by_player from teams');
        expect(new Set(rows.map((row) => row.invite_code)).size).toBe(3);
        for (const row of rows) {
          expect(row.invite_code).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{6}$/);
          expect(row.made_by_player).toBe(false);
        }
        const { rows: players } = await client.query('select name, team_joined_at from players order by name');
        expect(players[0].team_joined_at).toEqual(ana.created_at);
        expect(players[1].team_joined_at).toBeNull();
      } finally {
        await rm(before, { recursive: true, force: true });
      }
    } finally {
      client.release();
    }
  });

  it('keeps runs and video events as Plan 3 made them', async () => {
    const { rows: [player] } = await db.pool.query("insert into players (email, password_hash, name) values ($1, 'scrypt$x$y', 'Ana') returning id", [email('ana')]);
    const { rows: [run] } = await db.pool.query('insert into runs (player_id) values ($1) returning *', [player.id]);
    expect(run).toMatchObject({ status: 'active', score: null, pest_hits: 0, pest_touches: 0, eggs: 0, rings: 0, chain_rings: 0, finished_at: null, flag_reason: null });
    await expect(db.pool.query("update runs set status = 'done' where id = $1", [run.id])).rejects.toThrow(/check constraint/);
    await db.pool.query('insert into video_events (run_id, piece) values ($1, 1)', [run.id]);
    await expect(db.pool.query('insert into video_events (run_id, piece) values ($1, 1)', [run.id])).rejects.toThrow(/duplicate key/);
    await expect(db.pool.query('insert into video_events (run_id, piece) values ($1, 6)', [run.id])).rejects.toThrow(/check constraint/);
  });
});
