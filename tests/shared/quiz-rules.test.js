import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { OPTION_COUNT, validQuestion, validChoice } from '../../shared/quiz-rules.js';

const good = { balloon: 2, body: 'Callisto is a herbicide for which crop above all?', options: ['Rice', 'Maize', 'Cotton', 'Potatoes'], correct: 1 };

describe('validQuestion', () => {
  it('cleans a good question and publishes it unless told otherwise', () => {
    expect(validQuestion({ ...good, body: '  Callisto is a herbicide   for which crop above all? ', options: [' Rice', 'Maize ', 'Cotton', 'Potatoes'] }, config)).toEqual({ ...good, published: true });
    expect(validQuestion({ ...good, published: false }, config)).toEqual({ ...good, published: false });
    expect(OPTION_COUNT).toBe(4);
  });

  it('refuses an unknown balloon, an empty or long body, bad options, a correct index outside them, a published flag that is not a boolean', () => {
    const bad = [
      null,
      'text',
      { ...good, balloon: 5 },
      { ...good, balloon: '2' },
      { ...good, body: '   ' },
      { ...good, body: 'x'.repeat(config.quiz.maxQuestionChars + 1) },
      { ...good, options: ['Rice', 'Maize', 'Cotton'] },
      { ...good, options: ['Rice', 'Maize', 'Cotton', 'Potatoes', 'Wheat'] },
      { ...good, options: ['Rice', '  ', 'Cotton', 'Potatoes'] },
      { ...good, options: ['Rice', 'x'.repeat(config.quiz.maxOptionChars + 1), 'Cotton', 'Potatoes'] },
      { ...good, options: 'Rice, Maize' },
      { ...good, correct: 4 },
      { ...good, correct: -1 },
      { ...good, correct: '1' },
      { ...good, published: 'yes' },
    ];
    for (const input of bad) expect(validQuestion(input, config), JSON.stringify(input)).toBeNull();
    expect(validQuestion({ ...good, body: 'x'.repeat(config.quiz.maxQuestionChars) }, config)).not.toBeNull();
    expect(validQuestion({ ...good, options: ['Rice', 'x'.repeat(config.quiz.maxOptionChars), 'Cotton', 'Potatoes'] }, config)).not.toBeNull();
  });
});

describe('validChoice', () => {
  it('accepts 0 to 3 and nothing else', () => {
    for (const choice of [0, 1, 2, 3]) expect(validChoice(choice)).toBe(true);
    for (const choice of [-1, 4, 1.5, '1', null, undefined]) expect(validChoice(choice)).toBe(false);
  });
});
