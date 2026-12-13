import { noteFace } from './note-icons.js';
import { DIVE_RADIO_COPY, radioSpeakerLine, radioLiveLine } from './copy.js';

// The crew radio (Plan 2b, direction C): one dive note at a time in the bottom right corner, a
// crew member's portrait, the speaker line ('Lookout · alert') in the category color, the text
// typing in at notes.typeCharsPerSec with a five-bar waveform, then 'Esc to close'. It hides
// itself notes.showSec after the text has typed in, or at once on a click or hide() (game.js
// routes Esc here first). Screen readers get the whole note at once from a polite live region;
// the typed copy is hidden from them. Under reduced motion the text shows whole and nothing moves.
// relabel() redraws the radio's own labels in the language in force; a note on air keeps its words
// until the next one (a language change, Task 11b).
export function createDiveRadio(
  root,
  { notes, brandMarks = {}, reducedMotion = false, onOpenChange = () => {}, doc = document, setTimer = setTimeout, clearTimer = clearTimeout },
) {
  const element = doc.createElement('div');
  element.className = 'radio';
  element.setAttribute('role', 'group');
  element.innerHTML = `
    <div class="radio__face"></div>
    <div class="radio__body">
      <div class="radio__top">
        <span class="radio__who"></span>
        <span class="radio__wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
        <span class="radio__close"></span>
      </div>
      <p class="radio__text" aria-hidden="true"></p>
    </div>
    <p class="radio__live" aria-live="polite"></p>`;
  const face = element.querySelector('.radio__face');
  const who = element.querySelector('.radio__who');
  const text = element.querySelector('.radio__text');
  const live = element.querySelector('.radio__live');
  function relabel() {
    element.setAttribute('aria-label', DIVE_RADIO_COPY.regionLabel);
    element.querySelector('.radio__close').textContent = DIVE_RADIO_COPY.close;
  }
  relabel();
  root.append(element);

  let open = false;
  let timer = null;

  function clear() {
    clearTimer(timer);
    timer = null;
  }

  function hide() {
    clear();
    if (!open) return;
    open = false;
    element.classList.remove('is-open', 'is-typing');
    live.textContent = '';
    onOpenChange(false);
  }

  function drawFace(note) {
    const picture = noteFace(note, brandMarks);
    face.classList.toggle('is-mark', Boolean(picture.mark));
    face.innerHTML = picture.portrait ?? '';
    if (picture.mark) {
      const img = doc.createElement('img');
      img.setAttribute('src', picture.mark);
      img.setAttribute('alt', '');
      face.append(img);
    }
    if (picture.badge) {
      const badge = doc.createElement('span');
      badge.className = 'radio__badge';
      badge.innerHTML = picture.badge;
      face.append(badge);
    }
  }

  function typed() {
    element.classList.remove('is-typing');
    timer = setTimer(hide, notes.showSec * 1000);
  }

  function showNote(note) {
    clear();
    element.classList.remove('radio--tip', 'radio--fact', 'radio--alert');
    element.classList.add(`radio--${note.category}`);
    element.dataset.note = note.id;
    drawFace(note);
    who.textContent = radioSpeakerLine(note);
    live.textContent = radioLiveLine(note);
    const wasOpen = open;
    open = true;
    element.classList.add('is-open');
    if (!wasOpen) onOpenChange(true);

    if (reducedMotion) {
      text.textContent = note.text;
      typed();
      return;
    }
    const characters = [...note.text];
    let shown = 0;
    text.textContent = '';
    element.classList.add('is-typing');
    const step = () => {
      shown += 1;
      text.textContent = characters.slice(0, shown).join('');
      if (shown < characters.length) timer = setTimer(step, 1000 / notes.typeCharsPerSec);
      else typed();
    };
    timer = setTimer(step, 1000 / notes.typeCharsPerSec);
  }

  element.addEventListener('click', hide);

  return {
    element,
    showNote,
    hide,
    relabel,
    isOpen: () => open,
    dispose() {
      clear();
      element.remove();
    },
  };
}
