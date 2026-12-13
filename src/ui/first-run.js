import { FIRST_RUN_COPY } from './copy.js';
import { FIRST_RUN_STEPS } from '../game/first-run.js';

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
export function createFirstRunShell(root, { doc = document } = {}) {
  const layer = doc.createElement('div');
  layer.className = 'first-run';
  const panel = doc.createElement('div');
  panel.className = 'first-run__panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  layer.append(panel);
  let onEscape = null;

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

  return {
    layer,
    show({ step, node, focus = null, labelledBy = null, onEscape: handler = null, done = [] }) {
      onEscape = handler;
      panel.replaceChildren(node, progressLine(step, FIRST_RUN_STEPS.total, { done, doc }));
      if (labelledBy) panel.setAttribute('aria-labelledby', labelledBy);
      else panel.removeAttribute('aria-labelledby');
      focus?.focus();
    },
    close() {
      doc.removeEventListener('keydown', onKeydown);
      layer.remove();
      onEscape = null;
    },
  };
}
