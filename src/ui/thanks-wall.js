// The thank-you wall (thank-you board): every note full screen as paper slips over the frozen tank.
// A sibling of src/ui/thanks-card.js: the game opens it and waits for the promise, which resolves
// when the X or Escape closes it.
//
// showThanksWall(root, { load, now }, { doc }) -> Promise<void>
//   load(before)  resolves { status, body: { notes, total } } (api.thanks); before is the id of the
//                 oldest note shown, or null for the first page
//   now()         the clock for "2 hours ago"
// Every note and every line goes in with textContent, never as markup. No author is ever shown.
import { config } from '../../shared/config.js';
import { THANKS_COPY, thanksAgo, thanksWallTotal } from './copy.js';

let wallCount = 0;

const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

// The same id always gives the same colour and the same small tilt (degrees, both ways).
function slipLook(id) {
  const palette = config.thankBoard.colors.slips;
  const max = config.thanks.wallMaxTiltDeg;
  const unit = (((Math.abs(id) * 2654435761) % 2001) / 1000) - 1;
  return { color: hex(palette[Math.abs(id) % palette.length]), tilt: Math.round(unit * max * 100) / 100 };
}

export function showThanksWall(root, { load, now = () => Date.now() }, { doc = document } = {}) {
  return new Promise((resolve) => {
    wallCount += 1;
    const titleId = `thanks-wall-title-${wallCount}`;
    const { pageSize } = config.thanks;
    const backdrop = doc.createElement('div');
    backdrop.className = 'card-backdrop card-backdrop--thanks-wall';
    backdrop.innerHTML = `
      <div class="thanks-wall" role="dialog" aria-modal="true" aria-labelledby="${titleId}" tabindex="-1">
        <header class="thanks-wall__head">
          <div class="thanks-wall__heading">
            <h2 class="thanks-wall__title" id="${titleId}"></h2>
            <p class="thanks-wall__total"></p>
          </div>
          <button type="button" class="thanks-wall__close"><span aria-hidden="true">&times;</span></button>
        </header>
        <div class="thanks-wall__scroll">
          <p class="thanks-wall__empty" hidden></p>
          <ul class="thanks-wall__grid"></ul>
          <button type="button" class="card__button card__button--secondary thanks-wall__more" hidden></button>
        </div>
        <p class="thanks-wall__hint"></p>
      </div>`;
    const q = (selector) => backdrop.querySelector(selector);
    q('.thanks-wall__title').textContent = THANKS_COPY.title;
    const close = q('.thanks-wall__close');
    close.setAttribute('aria-label', THANKS_COPY.close);
    const totalEl = q('.thanks-wall__total');
    const empty = q('.thanks-wall__empty');
    const grid = q('.thanks-wall__grid');
    const more = q('.thanks-wall__more');
    more.textContent = THANKS_COPY.more;
    q('.thanks-wall__hint').textContent = THANKS_COPY.wallHint;

    let closed = false;
    // null until a load succeeds: the count is unknown, so it is not shown.
    let total = null;
    const shown = new Set();
    let lastId = null;
    let loading = false;

    function addNote(entry) {
      if (shown.has(entry.id)) return;
      shown.add(entry.id);
      const { color, tilt } = slipLook(entry.id);
      const item = doc.createElement('li');
      item.className = 'thanks-wall__slip';
      item.style.backgroundColor = color;
      item.style.setProperty('--tilt', String(tilt));
      const text = doc.createElement('p');
      text.className = 'thanks-wall__text';
      text.textContent = entry.body;
      const time = doc.createElement('p');
      time.className = 'thanks-wall__time';
      time.textContent = thanksAgo(entry.createdAt, now());
      item.append(text, time);
      grid.append(item);
    }

    async function fetchPage(before) {
      loading = true;
      more.disabled = true;
      let answer = null;
      try {
        answer = await load(before);
      } catch {
        answer = null;
      }
      loading = false;
      if (closed) return;
      const ok = answer && answer.status === 200 && answer.body && Array.isArray(answer.body.notes);
      if (!ok) {
        const text = answer && answer.status === 401 ? THANKS_COPY.session : THANKS_COPY.loadFailed;
        if (grid.children.length === 0 || (answer && answer.status === 401)) {
          empty.textContent = text;
          empty.hidden = false;
        }
        more.disabled = false;
        return;
      }
      const { notes } = answer.body;
      total = answer.body.total ?? total;
      totalEl.textContent = total === null ? '' : thanksWallTotal(total);
      for (const entry of notes) addNote(entry);
      if (notes.length) lastId = notes[notes.length - 1].id;
      empty.hidden = grid.children.length > 0;
      if (!empty.hidden) empty.textContent = THANKS_COPY.empty;
      more.hidden = notes.length < pageSize;
      more.disabled = false;
    }

    function finish() {
      if (closed) return;
      closed = true;
      doc.removeEventListener('keydown', onKeydown);
      backdrop.remove();
      resolve();
    }

    function onKeydown(event) {
      if (event.isComposing || event.keyCode === 229) return;
      if (event.code === 'Escape') {
        // Stops the same key reaching input.js on window (the Pause card would open).
        event.stopPropagation();
        finish();
      }
    }

    close.addEventListener('click', finish);
    more.addEventListener('click', () => {
      if (!loading && lastId !== null) fetchPage(lastId);
    });
    doc.addEventListener('keydown', onKeydown);
    root.append(backdrop);
    close.focus();
    fetchPage(null);
  });
}
