// The End card (Plan 4c): a full-screen celebration over the
// stopped tank, no card frame. Top to bottom: the pill, the title, the five piece tiles, the score
// with slow rays behind it, the status line, the breakdown row, Keep diving and Play again, the
// hint, the text buttons (Share score, Leaderboard, Main menu), the two marks bottom left.
// Confetti falls while it is open. Every motion is off under prefers-reduced-motion.
//
// showEndCard(root, model, options) returns { choice, setStatus, setTeam, showCopied, showShareFallback }:
//   choice             resolves the chosen button id and removes the screen; a `stay` button
//                      (Share) calls onAction(id) instead and the screen stays
//   setStatus(view)    the status line from endStatusView (src/ui/copy.js): parts and muted
//   setTeam(tile, text) the team part after the status (a DOM node and "Los Gauchos rank 4"), or
//                      setTeam(null) to hide it
//   showCopied(ms)     Share score turns green and reads Copied for ms milliseconds
//   showShareFallback(text) a selectable box with the Share text, only when the clipboard refused
// model: endCard(...) from copy.js plus pieces [{ id, color }], logos [{ src, alt }], and
// countUp (false on the second showing, the score is already known).
import { SHARE_COPY, formatScore, scoreLabel, signedPoints, piecesFoundLabel, pieceTileLabel, shareFallbackLine } from './copy.js';
import { hexColor } from '../game/math.js';
import { flashCopied } from './share.js';

// Confetti pieces: a stable spread (a small linear congruential sequence, no Math.random) so the
// screen looks the same every time and the tests can count them.
const CONFETTI_COUNT = 70;
const CONFETTI_COLORS = ['var(--color-accent)', 'var(--color-title-top)', 'var(--color-success)', 'var(--team-2)', 'var(--color-alert)', '#ffffff'];
function confettiStyles(count) {
  let seed = 7;
  const next = () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
  const styles = [];
  for (let i = 0; i < count; i += 1) {
    const left = (next() * 100).toFixed(1);
    const width = 6 + Math.round(next() * 8);
    const height = 10 + Math.round(next() * 10);
    const duration = (5 + next() * 6).toFixed(1);
    const delay = (-next() * 10).toFixed(1);
    const round = next() < 0.25;
    styles.push(`left:${left}%;width:${width}px;height:${height}px;border-radius:${round ? '50%' : '2px'};background:${CONFETTI_COLORS[i % CONFETTI_COLORS.length]};animation-duration:${duration}s;animation-delay:${delay}s`);
  }
  return styles;
}

// The score counts up from 0 over countUpMs in steps of stepMs; reduced motion shows it at once.
const COUNT_UP_MS = 1200;
const COUNT_STEP_MS = 40;

export function showEndCard(
  root,
  { badge, title, score, cells, hint, buttons, pieces, logos = [], countUp = true },
  { doc = document, reducedMotion = false, onAction = () => {}, setTimer = setTimeout, clearTimer = clearTimeout } = {},
) {
  const screen = doc.createElement('div');
  screen.className = 'end';
  screen.innerHTML = `
    <div class="end__confetti" aria-hidden="true"></div>
    <div class="end__dialog" role="dialog" aria-modal="true" aria-labelledby="end-title">
      <div class="end__stack">
        <span class="end__badge"></span>
        <h2 class="end__title" id="end-title"></h2>
        <div class="end__pieces"></div>
        <div class="end__score-wrap">
          <div class="end__rays" aria-hidden="true"></div>
          <div class="end__score"></div>
          <p class="end__status" role="status"></p>
        </div>
        <div class="end__cells"></div>
        <div class="end__actions">
          <div class="end__main"></div>
          <span class="end__hint"></span>
          <div class="end__links"></div>
          <p class="end__share" hidden></p>
        </div>
      </div>
    </div>
    <footer class="end__footer"></footer>`;
  if (!reducedMotion) {
    const confetti = screen.querySelector('.end__confetti');
    for (const style of confettiStyles(CONFETTI_COUNT)) {
      const piece = doc.createElement('span');
      piece.setAttribute('style', style);
      confetti.append(piece);
    }
  }
  screen.querySelector('.end__badge').textContent = badge;
  screen.querySelector('.end__title').textContent = title;

  const tiles = screen.querySelector('.end__pieces');
  tiles.setAttribute('aria-label', piecesFoundLabel(pieces.length, pieces.length));
  pieces.forEach((piece, index) => {
    const tile = doc.createElement('div');
    tile.className = 'end__piece';
    tile.dataset.piece = String(piece.id);
    tile.dataset.tilt = String(index % 5);
    tile.style.setProperty('--tile-color', hexColor(piece.color));
    tile.setAttribute('aria-label', pieceTileLabel(piece.id));
    tile.textContent = String(piece.id);
    tiles.append(tile);
  });

  const scoreElement = screen.querySelector('.end__score');
  scoreElement.setAttribute('aria-label', scoreLabel(score));
  const timers = new Set();
  function showScore(value) {
    scoreElement.textContent = formatScore(value);
  }
  if (countUp && !reducedMotion && score > 0) {
    showScore(0);
    const started = Date.now();
    const tick = () => {
      const t = Math.min(1, (Date.now() - started) / COUNT_UP_MS);
      // Eases out: fast first, settling on the last digits.
      showScore(Math.round(score * (1 - (1 - t) * (1 - t))));
      if (t < 1) {
        const timer = setTimer(() => {
          timers.delete(timer);
          tick();
        }, COUNT_STEP_MS);
        timers.add(timer);
      }
    };
    tick();
  } else {
    showScore(score);
  }

  const status = screen.querySelector('.end__status');
  let teamPart = null;
  function setStatus(view) {
    status.replaceChildren();
    status.classList.toggle('is-muted', view.muted);
    for (const part of view.parts) {
      const span = doc.createElement('span');
      span.className = part.type === 'pill' ? 'end__pill' : part.type === 'climb' ? 'end__climb' : 'end__status-text';
      span.textContent = part.text;
      status.append(span);
    }
    if (teamPart && view.team) status.append(teamPart);
  }
  function setTeam(tile, text) {
    teamPart = null;
    if (tile) {
      teamPart = doc.createElement('span');
      teamPart.className = 'end__team';
      const words = doc.createElement('span');
      words.textContent = text;
      teamPart.append(tile, words);
    }
    const old = status.querySelector('.end__team');
    if (old) old.remove();
    // The team part follows a ranked status; setStatus decides whether it shows.
    if (teamPart && status.querySelector('.end__status-text, .end__pill') && !status.classList.contains('is-muted')) status.append(teamPart);
  }

  const row = screen.querySelector('.end__cells');
  row.style.setProperty('--cells', String(cells.length));
  for (const cell of cells) {
    const element = doc.createElement('div');
    element.className = `end__cell end__cell--${cell.tone}`;
    element.dataset.cell = cell.id;
    const value = doc.createElement('span');
    value.className = 'end__cell-value';
    value.textContent = signedPoints(cell.points);
    const label = doc.createElement('span');
    label.className = 'end__cell-label';
    label.textContent = cell.label;
    element.append(value, label);
    row.append(element);
  }

  screen.querySelector('.end__hint').textContent = hint;
  const share = screen.querySelector('.end__share');

  let resolveChoice;
  const choice = new Promise((resolve) => {
    resolveChoice = resolve;
  });
  function finish(id) {
    doc.removeEventListener('keydown', onKeydown);
    for (const timer of timers) clearTimer(timer);
    screen.remove();
    resolveChoice(id);
  }
  function onKeydown(event) {
    if (event.code !== 'Escape') return;
    // Stops the same key reaching input.js on window, which would pause the tank that is about to
    // resume (the same reason as in cards.js).
    event.stopPropagation();
    finish(buttons[0].id);
  }

  const main = screen.querySelector('.end__main');
  const links = screen.querySelector('.end__links');
  const elements = buttons.map(({ id, label, icon, stay }, index) => {
    const el = doc.createElement('button');
    el.type = 'button';
    el.dataset.id = id;
    el.textContent = label;
    if (index === 0) el.className = 'end__button end__button--primary';
    else if (index === 1) el.className = 'end__button end__button--secondary';
    else el.className = 'end__link';
    if (icon) el.insertAdjacentHTML('afterbegin', icon);
    if (stay) el.addEventListener('click', () => onAction(id));
    else el.addEventListener('click', () => finish(id), { once: true });
    (index < 2 ? main : links).append(el);
    return el;
  });

  const footer = screen.querySelector('.end__footer');
  for (const { src, alt } of logos) {
    const img = doc.createElement('img');
    img.className = 'end__logo';
    img.setAttribute('src', src);
    img.setAttribute('alt', alt);
    footer.append(img);
  }

  doc.addEventListener('keydown', onKeydown);
  root.append(screen);
  elements[0].focus();

  return {
    choice,
    setStatus,
    setTeam,
    showCopied(ms) {
      const button = elements.find((el) => el.dataset.id === 'share');
      if (button) flashCopied(button, { label: SHARE_COPY.copied, ms, doc });
    },
    // Only when the clipboard refused (spec 4.3): the failed line and the text to select by hand.
    showShareFallback(text) {
      share.textContent = shareFallbackLine(text);
      share.hidden = false;
    },
  };
}
