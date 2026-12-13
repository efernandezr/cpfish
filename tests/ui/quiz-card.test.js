// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { showQuizCard } from '../../src/ui/quiz-card.js';
import { QUIZ_COPY } from '../../src/ui/copy.js';

let root;

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});

afterEach(() => {
  document.body.replaceChildren();
});

const QUESTION = { number: 3, total: 10, body: 'Callisto is a herbicide for which crop above all?', options: ['Rice', 'Maize', 'Cotton', 'Potatoes'] };
const open = () => showQuizCard(root, { balloon: 2 });
const key = (code, options = {}) => document.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true, ...options }));
const option = (index) => root.querySelector(`.quiz__option[data-choice="${index}"]`);
const texts = (selector) => [...root.querySelectorAll(selector)].map((el) => el.textContent);
// A promise that has not resolved yet keeps this sentinel.
const settled = (promise) => Promise.race([promise.then(() => 'settled'), new Promise((resolve) => setTimeout(() => resolve('pending'), 0))]);

describe('showQuizCard', () => {
  it('shows the balloon, the count, the question and four numbered answers in a compact framed card, the first focused', () => {
    const card = open();
    card.ask(QUESTION);
    expect(root.querySelector('.card-backdrop--quiz .card.quiz')).not.toBeNull();
    expect(root.querySelector('.quiz__title').textContent).toBe('Challenge 2');
    expect(root.querySelector('[role="dialog"]').getAttribute('aria-labelledby')).toBe(root.querySelector('.quiz__title').id);
    expect(root.querySelector('.quiz__count').textContent).toBe('Question 3 of 10');
    expect(root.querySelector('.quiz__question').textContent).toBe(QUESTION.body);
    expect(texts('.quiz__key')).toEqual(['1', '2', '3', '4']);
    expect(texts('.quiz__text')).toEqual(QUESTION.options);
    expect(document.activeElement).toBe(root.querySelector('.quiz'));
    expect(root.querySelector('.quiz__actions').hidden).toBe(true);
    expect(root.querySelector('.quiz__result').textContent).toBe('');
  });

  it('chooses with the keys 1 to 4 or a click, once, and disables the answers while waiting', async () => {
    const card = open();
    const asked = card.ask(QUESTION);
    key('Digit2');
    await expect(asked).resolves.toBe(1);
    expect([...root.querySelectorAll('.quiz__option')].every((button) => button.disabled)).toBe(true);
    // A second key or click changes nothing now.
    key('Digit3');
    option(3).click();
    card.setWaiting(true);
    expect(root.querySelector('.quiz').getAttribute('aria-busy')).toBe('true');
    const again = open();
    const clicked = again.ask({ ...QUESTION, number: 4 });
    root.querySelectorAll('.quiz__option[data-choice="3"]')[1].click();
    await expect(clicked).resolves.toBe(3);
    const numpad = open();
    const typed = numpad.ask(QUESTION);
    key('Numpad1');
    await expect(typed).resolves.toBe(0);
  });

  it('marks the chosen and the right answer with the result line: right, or wrong with the answer named', () => {
    const card = open();
    card.ask(QUESTION);
    key('Digit2');
    card.showResult({ correct: true, answer: 1, points: 100 });
    expect(option(1).classList.contains('is-chosen')).toBe(true);
    expect(option(1).classList.contains('is-right')).toBe(true);
    expect(root.querySelector('.quiz__result').textContent).toBe('+100 Right!');
    expect(root.querySelector('.quiz__result').className).toBe('quiz__result is-right');
    const wrong = open();
    wrong.ask(QUESTION);
    key('Digit4');
    wrong.showResult({ correct: false, answer: 1, points: 100 });
    const second = root.querySelectorAll('.quiz')[1];
    expect(second.querySelector('[data-choice="3"]').classList.contains('is-chosen')).toBe(true);
    expect(second.querySelector('[data-choice="1"]').classList.contains('is-right')).toBe(true);
    expect(second.querySelector('[data-choice="3"]').classList.contains('is-right')).toBe(false);
    expect(second.querySelector('.quiz__result').textContent).toBe('Not this one. The answer was 2.');
    expect(second.querySelector('.quiz__result').className).toBe('quiz__result is-wrong');
  });

  it('shows the practice or offline line instead of a result, marking nothing', () => {
    const card = open();
    card.ask(QUESTION);
    key('Digit1');
    card.showResult({ note: QUIZ_COPY.practice });
    expect(root.querySelector('.quiz__result').textContent).toBe('Practice dive: the board checks answers, so this one does not count.');
    expect(root.querySelector('.quiz__result').className).toBe('quiz__result is-note');
    expect(root.querySelector('.is-chosen')).toBeNull();
    expect(root.querySelector('.is-right')).toBeNull();
    card.showResult({ note: QUIZ_COPY.offline });
    expect(root.querySelector('.quiz__result').textContent).toBe('The board is offline: this answer does not count.');
  });

  it('offers Another question (Enter, focused) and Back to the dive (Escape) after a result, then the next question in place', async () => {
    const card = open();
    card.ask(QUESTION);
    key('Digit2');
    card.showResult({ correct: true, answer: 1, points: 100 });
    const next = card.showNext({ last: false });
    expect(texts('.quiz__actions button')).toEqual(['Another question', 'Back to the dive']);
    expect(document.activeElement).toBe(root.querySelector('[data-id="another"]'));
    expect(root.querySelector('.quiz__note').hidden).toBe(true);
    key('Enter');
    await expect(next).resolves.toBe('another');
    card.ask({ ...QUESTION, number: 4, body: 'Which of these is a Syngenta seeds brand?', options: ['Pioneer', 'NK', 'DEKALB', 'Asgrow'] });
    expect(root.querySelectorAll('.quiz')).toHaveLength(1);
    expect(root.querySelector('.quiz__count').textContent).toBe('Question 4 of 10');
    expect(texts('.quiz__text')).toEqual(['Pioneer', 'NK', 'DEKALB', 'Asgrow']);
    expect(root.querySelector('.quiz__result').textContent).toBe('');
    expect(root.querySelector('.is-right')).toBeNull();
    expect(root.querySelector('.quiz__actions').hidden).toBe(true);
    key('Digit1');
    card.showResult({ correct: false, answer: 1, points: 100 });
    const back = card.showNext({ last: false });
    key('Escape');
    await expect(back).resolves.toBe('back');
    const clicked = open();
    clicked.ask(QUESTION);
    key('Digit1');
    clicked.showResult({ correct: false, answer: 1, points: 100 });
    const choice = clicked.showNext({ last: false });
    root.querySelectorAll('[data-id="back"]')[1].click();
    await expect(choice).resolves.toBe('back');
  });

  it('spends nothing on a held Enter or Space while asking, carried over from the previous phase', async () => {
    const card = open();
    card.ask(QUESTION);
    key('Digit2');
    card.showResult({ correct: true, answer: 1, points: 100 });
    const next = card.showNext({ last: false });
    key('Enter');
    await expect(next).resolves.toBe('another');
    const asked = card.ask({ ...QUESTION, number: 4 });
    key('Enter', { repeat: true });
    expect(await settled(asked)).toBe('pending');
    key('Space', { repeat: true });
    expect(await settled(asked)).toBe('pending');
    expect([...root.querySelectorAll('.quiz__option')].every((button) => !button.disabled)).toBe(true);
  });

  it('ends the last question with the no-more line and one button, which Enter and Escape both take', async () => {
    const card = open();
    card.ask({ ...QUESTION, number: 10 });
    key('Digit2');
    card.showResult({ correct: true, answer: 1, points: 100 });
    const next = card.showNext({ last: true });
    expect(root.querySelector('.quiz__note').hidden).toBe(false);
    expect(root.querySelector('.quiz__note').textContent).toBe('This challenge has no more questions for you in this dive.');
    expect(texts('.quiz__actions button')).toEqual(['Back to the dive']);
    expect(document.activeElement).toBe(root.querySelector('[data-id="back"]'));
    key('Enter');
    await expect(next).resolves.toBe('back');
    const other = open();
    other.ask({ ...QUESTION, number: 10 });
    key('Digit1');
    other.showResult({ correct: false, answer: 1, points: 100 });
    const escaped = other.showNext({ last: true });
    key('Escape');
    await expect(escaped).resolves.toBe('back');
  });

  it('leaves on Escape before a choice with null, stopping the key from reaching the window, and close removes the card', async () => {
    const card = open();
    const asked = card.ask(QUESTION);
    let reachedWindow = false;
    const listener = () => {
      reachedWindow = true;
    };
    window.addEventListener('keydown', listener);
    key('Escape');
    window.removeEventListener('keydown', listener);
    await expect(asked).resolves.toBeNull();
    expect(reachedWindow).toBe(false);
    expect(root.querySelector('.quiz')).not.toBeNull();
    card.close();
    expect(root.querySelector('.quiz')).toBeNull();
    // Once closed, nothing listens any more.
    const other = open();
    const pending = other.ask(QUESTION);
    other.close();
    await expect(pending).resolves.toBeNull();
    expect(await settled(Promise.resolve())).toBe('settled');
    key('Digit1');
    expect(root.querySelector('.quiz')).toBeNull();
  });

  it('shows the in-English line only when the copy has one', () => {
    expect(QUIZ_COPY.inEnglish).toBe('');
    open().ask(QUESTION);
    expect(root.querySelector('.quiz__english')).toBeNull();
    root.replaceChildren();
    const before = QUIZ_COPY.inEnglish;
    QUIZ_COPY.inEnglish = 'Las preguntas están en inglés.';
    try {
      open().ask(QUESTION);
      const lines = root.querySelectorAll('.quiz__english');
      expect(lines.length).toBe(1);
      expect(lines[0].textContent).toBe('Las preguntas están en inglés.');
      expect(root.querySelector('.quiz__question').nextElementSibling).toBe(lines[0]);
    } finally {
      QUIZ_COPY.inEnglish = before;
    }
  });

  it('marks the question and the answers as English for screen readers', () => {
    open().ask(QUESTION);
    expect(root.querySelector('.quiz__question').lang).toBe('en');
    expect([...root.querySelectorAll('.quiz__text')].map((el) => el.lang)).toEqual(['en', 'en', 'en', 'en']);
    expect(root.querySelector('.quiz__title').closest('[lang]')).toBeNull();
  });
});
