import { piecesFoundLabel, formatScore, scoreLabel, eggsCounter, eggsFoundLabel, END_CARD } from './copy.js';
import { NOTE_ICONS } from './note-icons.js';
import { createBridgeConsole } from './bridge-console.js';
import { hexColor } from '../game/math.js';

// Heads-up display, restyled after the reference (demo design section 6): the score large and
// amber at the top left, the piece segments numbered by piece id under it (filled with the
// team's color once found), stacked toasts and the controls hint, bottom center since Plan 4f.
// There is no clock on purpose (main spec 4.8). With `eggs` (how many Golden Eggs hide in the
// tank, Plan 2b) an egg counter sits next to the segments. With `bridge` ({ sonar: config.hud.sonar,
// reducedMotion }, Plan 4f) the Bridge console sits bottom left inside the HUD (so it hides with
// it): the sonar of the pieces (their positions from `pieces`), the captain, the team and rank, the
// pieces count and the comms line; H folds it with the hint. relabel(hintText) redraws every word
// in the language in force from the score, pieces and eggs it shows (a language change, Task 11b).
export function createHud(
  root,
  { pieces, eggs = 0, hintText, hintSeconds, toastMs, maxToasts, bridge: bridgeOptions = null, doc = document, setTimer = setTimeout, clearTimer = clearTimeout },
) {
  const element = doc.createElement('div');
  element.className = 'hud';
  element.innerHTML = `
    <div class="hud__panel">
      <div class="hud__score-row">
        <div class="hud__score"></div>
        <span class="hud__bonus" role="status" hidden></span>
      </div>
      <div class="hud__row">
        <div class="hud__pieces" role="status"></div>
        <div class="hud__eggs" role="status" hidden>${NOTE_ICONS.egg}<span class="hud__eggs-text"></span></div>
      </div>
      <div class="hud__net" role="status" hidden></div>
    </div>
    <div class="hud__toasts" aria-live="polite"></div>
    <div class="hud__hint"></div>`;
  const scoreElement = element.querySelector('.hud__score');
  const piecesElement = element.querySelector('.hud__pieces');
  const eggsElement = element.querySelector('.hud__eggs');
  eggsElement.hidden = eggs === 0;
  const net = element.querySelector('.hud__net');
  const bonusTag = element.querySelector('.hud__bonus');
  const toasts = element.querySelector('.hud__toasts');
  const hint = element.querySelector('.hud__hint');
  toasts.style.setProperty('--toast-ms', `${toastMs}ms`);
  for (const piece of pieces) {
    const segment = doc.createElement('span');
    segment.className = 'hud__segment';
    segment.dataset.piece = String(piece.id);
    segment.textContent = String(piece.id);
    segment.style.setProperty('--team-color', hexColor(piece.color));
    piecesElement.append(segment);
  }
  hint.textContent = hintText;
  bonusTag.textContent = END_CARD.bonusTag;
  const bridge = bridgeOptions
    ? createBridgeConsole(element, {
        variant: 'dive',
        pieces: pieces.map((piece) => ({ id: piece.id, color: hexColor(piece.color), position: piece.position })),
        sonar: bridgeOptions.sonar,
        reducedMotion: bridgeOptions.reducedMotion ?? false,
        doc,
        setTimer,
        clearTimer,
      })
    : null;
  root.append(element);

  let hintTimer = null;
  let collapsed = false;
  const toastTimers = new Set();
  let shownScore = 0;
  let shownFound = [];
  let shownEggs = 0;

  function setScore(score) {
    shownScore = score;
    scoreElement.textContent = formatScore(score);
    scoreElement.setAttribute('aria-label', scoreLabel(score));
  }

  function setFound(ids) {
    shownFound = ids;
    for (const segment of piecesElement.children) {
      segment.classList.toggle('is-found', ids.includes(Number(segment.dataset.piece)));
    }
    piecesElement.setAttribute('aria-label', piecesFoundLabel(ids.length, pieces.length));
    bridge?.setFound(ids);
  }

  function setHintVisible(visible) {
    hint.classList.toggle('is-hidden', !visible);
  }

  function setEggs(found) {
    shownEggs = found;
    eggsElement.querySelector('.hud__eggs-text').textContent = eggsCounter(found, eggs);
    eggsElement.setAttribute('aria-label', eggsFoundLabel(found, eggs));
    eggsElement.classList.toggle('has-found', found > 0);
  }

  setScore(0);
  setFound([]);
  setEggs(0);

  return {
    setScore,
    setFound,
    relabel(nextHint = hintText) {
      hint.textContent = nextHint;
      bonusTag.textContent = END_CARD.bonusTag;
      setScore(shownScore);
      setFound(shownFound);
      setEggs(shownEggs);
      bridge?.relabel();
    },
    // found: how many Golden Eggs the player has found this run.
    setEggs,
    // tone: 'gain' (+50), 'loss' (-25), 'piece' (+1,000 Team N), 'egg' (+250 Golden Egg), 'ring'
    // (+25 ring), 'chain' (+50 chain), 'quiz' (+100 quiz, Plan 4d) or 'notice' (a line, not points:
    // the low-detail switch, the quiz closed in a bonus dive), Plan 4b.
    showToast(text, tone = 'gain') {
      const toast = doc.createElement('div');
      toast.className = `hud__toast hud__toast--${tone}`;
      toast.textContent = text;
      toasts.append(toast);
      while (toasts.children.length > maxToasts) toasts.firstElementChild.remove();
      const timer = setTimer(() => {
        toastTimers.delete(timer);
        toast.remove();
      }, toastMs);
      toastTimers.add(timer);
    },
    // fadeMs > 0 fades the HUD in over that long (the intro's ending, Plan 4g); hiding is always
    // at once (visibility, styles.css).
    setVisible(visible, fadeMs = 0) {
      element.style.setProperty('--hud-fade-ms', `${fadeMs}ms`);
      element.classList.toggle('is-hidden', !visible);
    },
    startHintTimer() {
      collapsed = false;
      bridge?.setCollapsed(false);
      setHintVisible(true);
      clearTimer(hintTimer);
      hintTimer = setTimer(() => setHintVisible(false), hintSeconds * 1000);
    },
    // H (Plan 4f): the hint hides or shows, and the console folds with it. Folding is its own
    // state, never touched by the hint timer.
    toggleHint() {
      clearTimer(hintTimer);
      collapsed = !collapsed;
      setHintVisible(!collapsed);
      bridge?.setCollapsed(collapsed);
    },
    // The scoreboard's state during a dive (Plan 3, NET_COPY): a short tag under the score, or
    // nothing (null) while the server takes every event.
    setNetStatus(text) {
      net.textContent = text ?? '';
      net.hidden = !text;
    },
    // A bonus dive (Plan 4c): the "Bonus dive" tag beside the score, off again on reset.
    setBonus(on) {
      bonusTag.hidden = !on;
    },
    // The Bridge console (Plan 4f): who is diving (bridgeView, src/game/bridge-state.js), the
    // sonar's input each frame (the sub and the tank's time), and the comms line's item
    // (src/game/comms.js). Nothing happens without `bridge`.
    setBridge(view) {
      bridge?.setView(view);
    },
    setSonar(sub, time) {
      bridge?.setSonar(sub, time);
    },
    setComms(item) {
      bridge?.setComms(item);
    },
    dispose() {
      clearTimer(hintTimer);
      for (const timer of toastTimers) clearTimer(timer);
      bridge?.dispose();
      element.remove();
    },
  };
}
