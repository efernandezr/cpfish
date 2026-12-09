import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { config } from '../../shared/config.js';
import { useTestDatabase } from './helpers/db.js';
import { getAs, read } from './helpers/requests.js';
import { GET as authGet } from '../../api/auth/[action].js';
import { SAMPLES_FILE, readSamples, seedQuiz } from '../../scripts/db-seed-quiz.js';

const db = await useTestDatabase('seed-quiz');

describe('db/seed/quiz-samples.json', () => {
  it('holds forty valid sample questions, ten a balloon, marked as samples, without dashes', async () => {
    const samples = await readSamples();
    expect(samples).toHaveLength(config.quiz.maxPerBalloon * config.quiz.balloons.length);
    for (const balloon of config.quiz.balloons) expect(samples.filter((question) => question.balloon === balloon.id)).toHaveLength(config.quiz.maxPerBalloon);
    for (const question of samples) expect(question.options[question.correct]).toBeTruthy();
    const text = readFileSync(SAMPLES_FILE, 'utf8');
    expect(JSON.parse(text).note).toMatch(/sample/i);
    expect(text).not.toMatch(/[\u2013\u2014]/);
    expect(new Set(samples.map((question) => question.body)).size).toBe(samples.length);
  });
});

describe.skipIf(!db)('seedQuiz', () => {
  it('fills an empty pool once, published and numbered by balloon in file order, and adds nothing to a pool that has questions', async () => {
    const client = await db.pool.connect();
    try {
      expect(await seedQuiz(client)).toEqual({ inserted: 40, existing: 0 });
      const { rows } = await client.query('select balloon, position, published, correct, options from questions order by balloon, position');
      expect(rows).toHaveLength(40);
      expect(rows.slice(0, 10).map((row) => [row.balloon, row.position])).toEqual(Array.from({ length: 10 }, (_, i) => [1, i + 1]));
      expect(rows[0]).toMatchObject({ published: true, correct: 1, options: ['1996', '2000', '2004', '2010'] });
      expect(await seedQuiz(client)).toEqual({ inserted: 0, existing: 40 });
      expect((await client.query('select count(*)::int as count from questions')).rows[0].count).toBe(40);
      // The pool reaches the game through `me`, without the right answers.
      const { body } = await read(await authGet(getAs('/api/auth/me', null)));
      expect(body.quiz).toHaveLength(40);
      expect(body.quiz[0]).toEqual({ id: expect.any(Number), balloon: 1, body: 'In which year was Syngenta formed?', options: ['1996', '2000', '2004', '2010'] });
    } finally {
      client.release();
    }
  });
});
