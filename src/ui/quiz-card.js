// The quiz card (Plan 4d spec 5): a compact framed card low on the screen over the frozen tank,
// a sibling of showCard (src/ui/cards.js) that stays open from question to question. The game
// drives it (src/game/game.js, runQuiz): ask a question, wait for the server, show the result, ask
// whether to go on, close. Keys 1 to 4 and a click choose; Escape leaves before answering (the
// question is not spent) or after it (back to the dive); Enter takes the next question.
//
// showQuizCard(root, { balloon }, options) returns:
//   ask({ number, total, body, options })  shows the question; resolves the chosen option's index,
//                                          or null when Escape left the card before a choice
//   setWaiting(on)                         disables the options while the server answers
//   showResult({ correct, answer, points }) marks the chosen and the right option and writes
//                                          "+100 Right!" or "Not this one. The answer was 2."
//   showResult({ note })                   the practice or offline line instead (no marks)
//   showNext({ last })                     Another question (Enter) and Back to the dive (Escape);
//                                          on the last question only Back, under the no-more line;
//                                          resolves 'another' or 'back'
//   close()                                removes the card
// ask() focuses the dialog itself, not the first option, so a repeated or held Enter or Space from
// the previous phase (showNext, or the fire key while the tank is frozen) lands on nothing; a held
// Enter, NumpadEnter or Space is also stopped outright while asking (F2, Plan 4d final review).
// The question and the answers are English content (spec decision 8): they carry lang="en" so a
// screen reader on a Spanish or Portuguese page reads them with English pronunciation.
import { QUIZ_COPY, quizBalloonTitle, quizQuestionOf, quizRightLine, quizWrongLine } from './copy.js';

const KEYS = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3 };
let quizCount = 0;

export function showQuizCard(root, { balloon }, { doc = document } = {}) {
  quizCount += 1;
  const titleId = `quiz-title-${quizCount}`;
  const backdrop = doc.createElement('div');
  backdrop.className = 'card-backdrop card-backdrop--quiz';
  backdrop.innerHTML = `
    <div class="card quiz" role="dialog" aria-modal="true" aria-labelledby="${titleId}" tabindex="-1">
      <div class="quiz__head">
        <h2 class="card__title quiz__title" id="${titleId}"></h2>
        <span class="quiz__count"></span>
      </div>
      <p class="quiz__question" lang="en"></p>
      <div class="quiz__options" role="group"></div>
      <p class="quiz__result" role="status"></p>
      <p class="quiz__note" hidden></p>
      <div class="card__actions quiz__actions" hidden></div>
    </div>`;
  backdrop.querySelector('.quiz__title').textContent = quizBalloonTitle(balloon);
  const count = backdrop.querySelector('.quiz__count');
  const question = backdrop.querySelector('.quiz__question');
  // Questions stay in English (spec decision 8); in another language one line under the question
  // says so. English has no line.
  if (QUIZ_COPY.inEnglish) {
    const english = doc.createElement('p');
    english.className = 'quiz__english';
    english.textContent = QUIZ_COPY.inEnglish;
    question.after(english);
  }
  const optionsHolder = backdrop.querySelector('.quiz__options');
  optionsHolder.setAttribute('aria-label', QUIZ_COPY.optionsLabel);
  const result = backdrop.querySelector('.quiz__result');
  const note = backdrop.querySelector('.quiz__note');
  const actions = backdrop.querySelector('.quiz__actions');

  // phase: 'asking' (a choice resolves ask), 'waiting', 'result', 'next' (a button resolves
  // showNext) or 'closed'.
  let phase = 'closed';
  let resolveAsk = null;
  let resolveNext = null;
  let chosen = null;
  let options = [];

  function choose(index) {
    if (phase !== 'asking') return;
    phase = 'waiting';
    chosen = index;
    for (const button of options) button.disabled = true;
    resolveAsk?.(index);
    resolveAsk = null;
  }

  function onKeydown(event) {
    if (event.code === 'Escape') {
      // Stops the same key reaching input.js on window (the Pause card would open, cards.js).
      event.stopPropagation();
      if (phase === 'asking') {
        phase = 'closed';
        resolveAsk?.(null);
        resolveAsk = null;
      } else if (phase === 'next') {
        finishNext('back');
      }
      return;
    }
    if (phase === 'asking' && event.repeat && (event.code === 'Enter' || event.code === 'NumpadEnter' || event.code === 'Space')) {
      event.preventDefault();
      return;
    }
    if (phase === 'asking' && event.code in KEYS && KEYS[event.code] < options.length) {
      event.preventDefault();
      choose(KEYS[event.code]);
    } else if (phase === 'next' && (event.code === 'Enter' || event.code === 'NumpadEnter')) {
      event.preventDefault();
      finishNext(actions.querySelector('[data-id="another"]') ? 'another' : 'back');
    }
  }

  function finishNext(id) {
    if (phase !== 'next') return;
    phase = 'result';
    resolveNext?.(id);
    resolveNext = null;
  }

  doc.addEventListener('keydown', onKeydown);
  root.append(backdrop);

  return {
    ask({ number, total, body, options: texts }) {
      phase = 'asking';
      chosen = null;
      count.textContent = quizQuestionOf(number, total);
      question.textContent = body;
      result.textContent = '';
      result.className = 'quiz__result';
      note.hidden = true;
      actions.hidden = true;
      actions.replaceChildren();
      optionsHolder.replaceChildren();
      options = texts.map((text, index) => {
        const button = doc.createElement('button');
        button.type = 'button';
        button.className = 'quiz__option';
        button.dataset.choice = String(index);
        const key = doc.createElement('span');
        key.className = 'quiz__key';
        key.setAttribute('aria-hidden', 'true');
        key.textContent = String(index + 1);
        const label = doc.createElement('span');
        label.className = 'quiz__text';
        label.lang = 'en';
        label.textContent = text;
        button.append(key, label);
        button.addEventListener('click', () => choose(index));
        optionsHolder.append(button);
        return button;
      });
      backdrop.querySelector('.quiz').focus();
      return new Promise((resolve) => {
        resolveAsk = resolve;
      });
    },
    setWaiting(on) {
      backdrop.querySelector('.quiz').setAttribute('aria-busy', String(on));
      for (const button of options) button.disabled = on || phase !== 'asking';
    },
    showResult({ correct, answer, points, note: line }) {
      phase = 'result';
      for (const button of options) button.disabled = true;
      if (line !== undefined) {
        result.textContent = line;
        result.className = 'quiz__result is-note';
        return;
      }
      options[chosen]?.classList.add('is-chosen');
      options[answer]?.classList.add('is-right');
      result.textContent = correct ? quizRightLine(points) : quizWrongLine(answer + 1);
      result.className = correct ? 'quiz__result is-right' : 'quiz__result is-wrong';
    },
    showNext({ last }) {
      phase = 'next';
      note.textContent = QUIZ_COPY.noMore;
      note.hidden = !last;
      actions.replaceChildren();
      const buttons = last ? [{ id: 'back', label: QUIZ_COPY.back }] : [{ id: 'another', label: QUIZ_COPY.another }, { id: 'back', label: QUIZ_COPY.back }];
      const elements = buttons.map(({ id, label }, index) => {
        const button = doc.createElement('button');
        button.type = 'button';
        button.className = index === 0 ? 'card__button' : 'card__button card__button--secondary';
        button.dataset.id = id;
        button.textContent = label;
        button.addEventListener('click', () => finishNext(id));
        actions.append(button);
        return button;
      });
      actions.hidden = false;
      elements[0].focus();
      return new Promise((resolve) => {
        resolveNext = resolve;
      });
    },
    close() {
      phase = 'closed';
      doc.removeEventListener('keydown', onKeydown);
      backdrop.remove();
      resolveAsk?.(null);
      resolveNext?.('back');
      resolveAsk = null;
      resolveNext = null;
    },
  };
}
