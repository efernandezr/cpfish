import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { mulberry32 } from '../../src/game/scatter.js';
import { createRunState, completePiece, beginBonus } from '../../src/game/run-state.js';
import { createQuiz, nextQuestion, spendQuestion, questionCount, balloonState, createBalloonTriggers, checkBalloons } from '../../src/game/quiz.js';

const BALLOONS = config.quiz.balloons;
// Ten questions on balloon 1 (ids 1 to 10), three on balloon 2 (11 to 13), none on 3 and 4, one on a
// balloon that does not exist.
const POOL = [
  ...Array.from({ length: 10 }, (_, i) => ({ id: i + 1, balloon: 1, body: `Q${i + 1}`, options: ['a', 'b', 'c', 'd'] })),
  ...[11, 12, 13].map((id) => ({ id, balloon: 2, body: `Q${id}`, options: ['a', 'b', 'c', 'd'] })),
  { id: 99, balloon: 7, body: 'Lost', options: ['a', 'b', 'c', 'd'] },
];
const quizWith = (seed = 1) => createQuiz(POOL, mulberry32(seed), BALLOONS);
const run = createRunState([1]);

describe('createQuiz', () => {
  it('groups the published questions by balloon, every id once, and drops an unknown balloon', () => {
    const quiz = quizWith();
    expect(Object.keys(quiz.balloons).map(Number)).toEqual([1, 2, 3, 4]);
    expect([...quiz.balloons[1].queue].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect([...quiz.balloons[2].queue].sort((a, b) => a - b)).toEqual([11, 12, 13]);
    expect(quiz.balloons[3]).toEqual({ queue: [], asked: [] });
    expect(quiz.balloons[4]).toEqual({ queue: [], asked: [] });
    expect(quiz.balloons[1].asked).toEqual([]);
  });

  it('shuffles each balloon with the seeded rng: the same seed gives the same order, another seed another', () => {
    expect(quizWith(1).balloons[1].queue).toEqual(quizWith(1).balloons[1].queue);
    expect(quizWith(1).balloons[1].queue).not.toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(quizWith(1).balloons[1].queue).not.toEqual(quizWith(2).balloons[1].queue);
  });

  it('leaves the pool and the balloon list alone', () => {
    const pool = POOL.map((question) => ({ ...question }));
    createQuiz(pool, mulberry32(3), BALLOONS);
    expect(pool).toEqual(POOL);
  });

  it('has empty queues from an empty pool', () => {
    const quiz = createQuiz([], mulberry32(1), BALLOONS);
    for (const balloon of BALLOONS) expect(quiz.balloons[balloon.id]).toEqual({ queue: [], asked: [] });
  });
});

describe('nextQuestion, spendQuestion and questionCount', () => {
  it('runs the queue down to null, spending each question once', () => {
    let quiz = quizWith();
    const seen = [];
    for (let i = 0; i < 3; i += 1) {
      const id = nextQuestion(quiz, 2);
      seen.push(id);
      expect(questionCount(quiz, 2)).toBe(3);
      quiz = spendQuestion(quiz, 2, id);
      expect(quiz.balloons[2].asked).toEqual(seen);
    }
    expect(nextQuestion(quiz, 2)).toBeNull();
    expect(seen.sort((a, b) => a - b)).toEqual([11, 12, 13]);
    expect(questionCount(quiz, 2)).toBe(3);
    expect(questionCount(quiz, 3)).toBe(0);
    expect(nextQuestion(quiz, 3)).toBeNull();
    expect(nextQuestion(quiz, 9)).toBeNull();
  });

  it('changes nothing for a question already spent, another balloon\'s, or an unknown balloon', () => {
    const quiz = quizWith();
    const first = nextQuestion(quiz, 1);
    const spent = spendQuestion(quiz, 1, first);
    expect(spendQuestion(spent, 1, first)).toBe(spent);
    expect(spendQuestion(quiz, 2, first)).toBe(quiz);
    expect(spendQuestion(quiz, 9, first)).toBe(quiz);
    // The balloons not touched keep their objects; the quiz given is not mutated.
    expect(spent.balloons[2]).toBe(quiz.balloons[2]);
    expect(quiz.balloons[1].queue).toContain(first);
  });
});

describe('balloonState', () => {
  it('is live with questions left, empty without, and closed in a bonus dive (a husk stays a husk)', () => {
    let quiz = quizWith();
    expect(balloonState(quiz, 1, run)).toBe('live');
    expect(balloonState(quiz, 3, run)).toBe('empty');
    expect(balloonState(quiz, 9, run)).toBe('empty');
    for (const id of [11, 12, 13]) quiz = spendQuestion(quiz, 2, id);
    expect(balloonState(quiz, 2, run)).toBe('empty');
    const bonus = beginBonus(completePiece(run, 1));
    expect(balloonState(quiz, 1, bonus)).toBe('closed');
    expect(balloonState(quiz, 2, bonus)).toBe('empty');
    expect(balloonState(quiz, 1, completePiece(run, 1))).toBe('live');
  });
});

describe('checkBalloons', () => {
  const trigger = { radius: 3, rearmFactor: 1.5 };
  const near = (balloon, dx) => ({ x: balloon.position.x + dx, y: balloon.position.y, z: balloon.position.z });
  const [one, two] = BALLOONS;

  it('touches an armed balloon within the radius and not again until the sub has left and come back', () => {
    const first = checkBalloons(createBalloonTriggers(BALLOONS), BALLOONS, [], near(one, 2.5), trigger);
    expect(first.touched).toBe(1);
    expect(first.state.armed[1]).toBe(false);
    const inside = checkBalloons(first.state, BALLOONS, [], near(one, 1), trigger);
    expect(inside.touched).toBeNull();
    const close = checkBalloons(inside.state, BALLOONS, [], near(one, 4), trigger);
    expect(close.state.armed[1]).toBe(false);
    const away = checkBalloons(close.state, BALLOONS, [], near(one, 4.6), trigger);
    expect(away.state.armed[1]).toBe(true);
    expect(checkBalloons(away.state, BALLOONS, [], near(one, 2), trigger).touched).toBe(1);
  });

  it('ignores a balloon outside the radius and the inert ones (the husks)', () => {
    const state = createBalloonTriggers(BALLOONS);
    expect(checkBalloons(state, BALLOONS, [], near(two, 3.1), trigger).touched).toBeNull();
    expect(checkBalloons(state, BALLOONS, [2], near(two, 1), trigger).touched).toBeNull();
    expect(checkBalloons(state, BALLOONS, [1], near(two, 1), trigger).touched).toBe(2);
  });

  it('does not mutate the previous state', () => {
    const state = createBalloonTriggers(BALLOONS);
    checkBalloons(state, BALLOONS, [], near(one, 0), trigger);
    expect(state.armed[1]).toBe(true);
  });
});
