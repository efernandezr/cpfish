// Seeds the sample quiz questions (db/seed/quiz-samples.json: forty from public sources, ten a
// balloon, the Plan 4d spec's appendix) into the questions table: `pnpm db:seed:quiz`. Never part
// of the build (spec 9). It inserts only into an empty pool (a second run adds nothing), publishes
// every sample and numbers them by balloon in file order. A database that is not on this machine
// is refused unless --remote is given: Enrique checks every answer first, then seeds production
// with `DATABASE_URL=<the production url> pnpm db:seed:quiz --remote`.
import pg from 'pg';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { config } from '../shared/config.js';
import { validQuestion } from '../shared/quiz-rules.js';
import { isLocalDatabaseUrl, migrationUrl } from './db-migrate.js';

export const SAMPLES_FILE = fileURLToPath(new URL('../db/seed/quiz-samples.json', import.meta.url));

// The questions of a samples file, cleaned by validQuestion; throws on a bad one (the file is ours
// to fix, never a reason to seed half a pool).
export async function readSamples(file = SAMPLES_FILE) {
  const { questions } = JSON.parse(await readFile(file, 'utf8'));
  return questions.map((question, index) => {
    const clean = validQuestion(question, config);
    if (!clean) throw new Error(`${path.basename(file)}: question ${index + 1} is not valid`);
    return clean;
  });
}

// client: a connected pg.Client or a pool client. Returns { inserted, existing }: inserted is 0
// when the pool already held questions (existing says how many). The count check and every insert
// run in one transaction, rolled back on a failure, so a halfway error leaves no partial pool.
export async function seedQuiz(client, { file = SAMPLES_FILE, log = () => {} } = {}) {
  await client.query('begin');
  try {
    const { rows } = await client.query('select count(*)::int as count from questions');
    if (rows[0].count > 0) {
      log(`quiz seed: the pool already holds ${rows[0].count} questions, nothing added`);
      await client.query('commit');
      return { inserted: 0, existing: rows[0].count };
    }
    const samples = await readSamples(file);
    const positions = {};
    for (const question of samples) {
      positions[question.balloon] = (positions[question.balloon] ?? 0) + 1;
      await client.query('insert into questions (balloon, body, options, correct, published, position) values ($1, $2, $3::jsonb, $4, $5, $6)', [
        question.balloon,
        question.body,
        JSON.stringify(question.options),
        question.correct,
        true,
        positions[question.balloon],
      ]);
    }
    await client.query('commit');
    log(`quiz seed: ${samples.length} sample questions added`);
    return { inserted: samples.length, existing: 0 };
  } catch (error) {
    await client.query('rollback');
    throw error;
  }
}

async function main() {
  const url = migrationUrl();
  if (!isLocalDatabaseUrl(url) && !process.argv.includes('--remote')) {
    console.error('quiz seed refuses to run: DATABASE_URL is not a database on this machine (add --remote to seed it on purpose)');
    process.exitCode = 1;
    return;
  }
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await seedQuiz(client, { log: (line) => console.log(line) });
  } finally {
    await client.end();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch((error) => {
    console.error('quiz seed failed:', error.message || error.code || String(error));
    process.exitCode = 1;
  });
}
