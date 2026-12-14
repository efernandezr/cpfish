// The thank-you card (thank-you board): a Deep glass card over the frozen tank where the player
// writes a note and reads the colleagues' notes, newest first. A sibling of src/ui/quiz-card.js:
// the game opens it and waits for the promise, which resolves when Back to the dive or Escape
// closes it.
//
// showThanksCard(root, { load, send, now }, { doc }) -> Promise<void>
//   load(before)  resolves { status, body: { notes, total } } (api.thanks); before is the id of the
//                 oldest note shown, or null for the first page
//   send(body)    resolves { status, body } (api.sendThanks): 201 with the note, 400, 401 or 429
//   now()         the clock for "2 hours ago"
// Every note and every line goes in with textContent, never as markup. Authors are never shown:
// the meta line reads "Anonymous", or "Your note" for the note this card just sent.
import { config } from '../../shared/config.js';
import { validThanks } from '../../shared/thanks-rules.js';
import { THANKS_COPY, thanksCounter, thanksLimit, thanksMeta, thanksTotal } from './copy.js';

let cardCount = 0;

export function showThanksCard(root, { load, send, now = () => Date.now() }, { doc = document } = {}) {
  return new Promise((resolve) => {
    cardCount += 1;
    const titleId = `thanks-title-${cardCount}`;
    const boxId = `thanks-box-${cardCount}`;
    const { maxChars, pageSize } = config.thanks;
    const backdrop = doc.createElement('div');
    backdrop.className = 'card-backdrop card-backdrop--thanks';
    backdrop.innerHTML = `
      <div class="card thanks" role="dialog" aria-modal="true" aria-labelledby="${titleId}" tabindex="-1">
        <h2 class="card__title thanks__title" id="${titleId}"></h2>
        <label class="thanks__label" for="${boxId}"></label>
        <textarea class="thanks__box" id="${boxId}" rows="2" autocomplete="off"></textarea>
        <div class="thanks__row">
          <span class="thanks__anonymous"></span>
          <span class="thanks__counter"></span>
        </div>
        <div class="thanks__send-row">
          <button type="button" class="card__button thanks__send"></button>
          <p class="thanks__status" role="status"></p>
        </div>
        <div class="thanks__head">
          <h3 class="thanks__list-title"></h3>
          <span class="thanks__total"></span>
        </div>
        <p class="thanks__empty" hidden></p>
        <ul class="thanks__list"></ul>
        <button type="button" class="card__button card__button--secondary thanks__more" hidden></button>
        <div class="card__actions thanks__actions">
          <button type="button" class="card__button card__button--secondary thanks__back"></button>
          <span class="thanks__esc"></span>
        </div>
      </div>`;
    const q = (selector) => backdrop.querySelector(selector);
    q('.thanks__title').textContent = THANKS_COPY.title;
    q('.thanks__label').textContent = THANKS_COPY.label;
    const box = q('.thanks__box');
    box.placeholder = THANKS_COPY.placeholder;
    q('.thanks__anonymous').textContent = THANKS_COPY.anonymous;
    const counter = q('.thanks__counter');
    const sendButton = q('.thanks__send');
    const status = q('.thanks__status');
    q('.thanks__list-title').textContent = THANKS_COPY.listTitle;
    const totalEl = q('.thanks__total');
    const empty = q('.thanks__empty');
    const list = q('.thanks__list');
    const more = q('.thanks__more');
    more.textContent = THANKS_COPY.more;
    const back = q('.thanks__back');
    back.textContent = THANKS_COPY.back;
    q('.thanks__esc').textContent = THANKS_COPY.escHint;

    let sending = false;
    let closed = false;
    // null until a load succeeds: the count is unknown, so it is neither shown nor incremented.
    let total = null;
    const shown = new Set();
    let lastId = null;
    let loading = false;

    function refresh() {
      const raw = [...box.value].length;
      counter.textContent = thanksCounter(raw, maxChars);
      counter.classList.toggle('is-over', raw > maxChars);
      sendButton.textContent = sending ? THANKS_COPY.sending : THANKS_COPY.send;
      sendButton.disabled = sending || raw > maxChars || !validThanks(box.value, maxChars);
    }

    function setStatus(text, kind = '') {
      status.textContent = text;
      status.className = kind ? `thanks__status is-${kind}` : 'thanks__status';
    }

    function renderTotal() {
      totalEl.textContent = total === null ? '' : thanksTotal(total);
    }

    function addNote(entry, { mine = false, first = false } = {}) {
      if (shown.has(entry.id)) return;
      shown.add(entry.id);
      const item = doc.createElement('li');
      item.className = mine ? 'thanks__note is-mine' : 'thanks__note';
      const text = doc.createElement('p');
      text.className = 'thanks__text';
      text.textContent = entry.body;
      const meta = doc.createElement('p');
      meta.className = 'thanks__meta';
      meta.textContent = thanksMeta(mine ? THANKS_COPY.yours : THANKS_COPY.author, entry.createdAt, now());
      item.append(text, meta);
      if (first) list.prepend(item);
      else list.append(item);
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
        if (before === null) {
          if (list.children.length === 0) {
            empty.textContent = text;
            empty.hidden = false;
          }
        } else if (answer && answer.status === 401) {
          setStatus(text, 'error');
        }
        more.disabled = false;
        return;
      }
      const { notes } = answer.body;
      total = answer.body.total ?? total;
      renderTotal();
      for (const entry of notes) addNote(entry);
      if (notes.length) lastId = notes[notes.length - 1].id;
      empty.hidden = list.children.length > 0;
      if (!empty.hidden) empty.textContent = THANKS_COPY.empty;
      more.hidden = notes.length < pageSize;
      more.disabled = false;
    }

    async function submit() {
      if (sending || sendButton.disabled) return;
      sending = true;
      refresh();
      setStatus('');
      let answer = null;
      try {
        answer = await send(box.value);
      } catch {
        answer = null;
      }
      sending = false;
      if (closed) return;
      if (answer && answer.status === 201 && answer.body?.note) {
        box.value = '';
        addNote(answer.body.note, { mine: true, first: true });
        if (total !== null) total += 1;
        renderTotal();
        empty.hidden = true;
        setStatus(THANKS_COPY.sent, 'ok');
      } else if (answer && answer.status === 429) {
        setStatus(thanksLimit(config.thanks.perDay), 'error');
      } else if (answer && answer.status === 401) {
        setStatus(THANKS_COPY.session, 'error');
      } else {
        setStatus(THANKS_COPY.sendFailed, 'error');
      }
      refresh();
    }

    function close() {
      if (closed) return;
      closed = true;
      doc.removeEventListener('keydown', onKeydown);
      backdrop.remove();
      resolve();
    }

    function onKeydown(event) {
      // An IME composition owns Enter (commit) and Escape (cancel); neither is ours.
      if (event.isComposing || event.keyCode === 229) return;
      if (event.code === 'Escape') {
        // Stops the same key reaching input.js on window (the Pause card would open).
        event.stopPropagation();
        close();
        return;
      }
      if (event.code === 'Enter' || event.code === 'NumpadEnter') {
        // A held Enter (the key that opened the card) never sends; on a button Enter clicks it.
        if (event.repeat) {
          event.preventDefault();
          return;
        }
        if (event.target?.tagName === 'BUTTON') return;
        event.preventDefault();
        submit();
      }
    }

    box.addEventListener('input', () => {
      refresh();
      if (status.className.includes('is-')) setStatus('');
    });
    sendButton.addEventListener('click', submit);
    more.addEventListener('click', () => {
      if (!loading && lastId !== null) fetchPage(lastId);
    });
    back.addEventListener('click', close);

    doc.addEventListener('keydown', onKeydown);
    root.append(backdrop);
    refresh();
    box.focus();
    fetchPage(null);
  });
}
