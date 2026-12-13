import { FIRST_RUN_COPY } from './copy.js';
import { FIRST_RUN_STEPS } from '../game/first-run.js';
import { onLanguageChange } from './lang/index.js';

// The progress line (P13): one dot a step and "2 of 4". Steps before the current one and any step
// in done (a skipped step 3 under an invite) are drawn as done. aria-label names the step.
export function progressLine(step, total, { done = [], doc = document } = {}) {
  const line = doc.createElement('div');
  line.className = 'first-run__progress';
  line.setAttribute('role', 'img');
  line.setAttribute('aria-label', FIRST_RUN_COPY.progressLabel(step, total));
  const dots = doc.createElement('span');
  dots.className = 'first-run__dots';
  dots.setAttribute('aria-hidden', 'true');
  for (let n = 1; n <= total; n += 1) {
    const dot = doc.createElement('i');
    dot.className = 'first-run__dot';
    if (n === step) dot.classList.add('is-current');
    else if (n < step || done.includes(n)) dot.classList.add('is-done');
    dots.append(dot);
  }
  const text = doc.createElement('span');
  text.className = 'first-run__count';
  text.setAttribute('aria-hidden', 'true');
  text.textContent = FIRST_RUN_COPY.progress(step, total);
  line.append(dots, text);
  return line;
}

// The first run's shell: one full-screen layer over the live tank, no menu, console, board or
// news around it. show() swaps the step's content in; one keydown listener hands Escape to the
// current step's handler (none: ignored) and never lets it reach the window, where the dive's
// own Escape (pause) listens.
// A language change while the shell is open (Task 11b) keeps the open step: the step's own
// relabel(code) (given to show) redraws its words in place, the progress line is drawn again, and
// the card does a short flip of flipMs (config.languages.flipMs; none under reduced motion).
export function createFirstRunShell(root, { doc = document, reducedMotion = false, flipMs = 0, setTimer = setTimeout, clearTimer = clearTimeout } = {}) {
  const layer = doc.createElement('div');
  layer.className = 'first-run';
  const panel = doc.createElement('div');
  panel.className = 'first-run__panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  layer.append(panel);
  let onEscape = null;
  let shown = null;
  let flipTimer = null;

  function onKeydown(event) {
    if (event.code !== 'Escape' && event.key !== 'Escape') return;
    // A card opened over the step (the invite card, Create a team) owns Escape while it is up.
    if (root.querySelector(':scope > .card-backdrop')) return;
    event.stopPropagation();
    event.preventDefault();
    onEscape?.();
  }
  doc.addEventListener('keydown', onKeydown);
  root.append(layer);

  function flip() {
    if (reducedMotion || !(flipMs > 0)) return;
    clearTimer(flipTimer);
    panel.style.setProperty('--flip-ms', `${flipMs}ms`);
    panel.classList.remove('is-flipping');
    // Read the layout so the animation starts again when a flip is already running.
    void panel.offsetWidth;
    panel.classList.add('is-flipping');
    flipTimer = setTimer(() => panel.classList.remove('is-flipping'), flipMs);
  }

  const offLanguage = onLanguageChange((code) => {
    if (!shown) return;
    shown.relabel?.(code);
    panel.lastElementChild?.replaceWith(progressLine(shown.step, FIRST_RUN_STEPS.total, { done: shown.done, doc }));
    flip();
  });

  return {
    layer,
    // relabel(code): the step's words in the new language, its state kept (a language change).
    show({ step, node, focus = null, labelledBy = null, onEscape: handler = null, done = [], relabel = null }) {
      onEscape = handler;
      shown = { step, done, relabel };
      panel.replaceChildren(node, progressLine(step, FIRST_RUN_STEPS.total, { done, doc }));
      if (labelledBy) panel.setAttribute('aria-labelledby', labelledBy);
      else panel.removeAttribute('aria-labelledby');
      focus?.focus();
    },
    close() {
      offLanguage();
      clearTimer(flipTimer);
      doc.removeEventListener('keydown', onKeydown);
      layer.remove();
      onEscape = null;
      shown = null;
    },
  };
}
