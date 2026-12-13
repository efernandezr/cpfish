import { LANGUAGE_COPY } from './copy.js';

// The language pill (onboarding spec): a button naming the current language; a click opens a list
// of the supported languages (config order, the current one marked aria-current). A pick of
// another language calls onPick(code) once; the current one or Escape just closes the list.
// Escape stops here, so it never reaches the title's or a card's own key handling. Language names
// are literal, the same in every language (no flags). A pick keeps the focus on the pill's button
// (the language changes live, Task 11b); update(code) redraws the pill for the language in force,
// called by the screen that owns it.
export function createLanguagePill(container, { current, languages, onPick, doc = document }) {
  const listId = `language-list-${(createLanguagePill.count = (createLanguagePill.count ?? 0) + 1)}`;
  const element = doc.createElement('div');
  element.className = 'language';

  const button = doc.createElement('button');
  button.type = 'button';
  button.className = 'language__button';
  button.setAttribute('aria-controls', listId);
  button.setAttribute('aria-expanded', 'false');

  const list = doc.createElement('div');
  list.className = 'language__list';
  list.setAttribute('role', 'group');
  list.id = listId;
  list.hidden = true;
  for (const code of languages) {
    const option = doc.createElement('button');
    option.type = 'button';
    option.className = 'language__option';
    option.dataset.code = code;
    option.textContent = LANGUAGE_COPY.names[code] ?? code;
    option.addEventListener('click', () => {
      const other = code !== current;
      close({ refocus: other });
      if (other) onPick(code);
    });
    list.append(option);
  }

  function update(code) {
    current = code;
    const name = LANGUAGE_COPY.names[current] ?? current;
    button.textContent = name;
    button.setAttribute('aria-label', LANGUAGE_COPY.pill(name));
    list.setAttribute('aria-label', LANGUAGE_COPY.label);
    for (const option of list.children) {
      if (option.dataset.code === current) option.setAttribute('aria-current', 'true');
      else option.removeAttribute('aria-current');
    }
  }
  update(current);

  function open() {
    list.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    doc.addEventListener('pointerdown', onOutside, true);
    element.addEventListener('focusout', onFocusOut);
    list.querySelector('[aria-current]')?.focus();
  }

  function onOutside(event) {
    if (!element.contains(event.target)) close();
  }

  function onFocusOut(event) {
    if (event.relatedTarget && !element.contains(event.relatedTarget)) close();
  }

  function close({ refocus = false } = {}) {
    list.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    doc.removeEventListener('pointerdown', onOutside, true);
    element.removeEventListener('focusout', onFocusOut);
    if (refocus) button.focus();
  }

  button.addEventListener('click', () => (list.hidden ? open() : close()));
  // Keys typed inside the pill belong to the pill: the title menu and the cards listen on the
  // document and must not act on them (Tab still moves focus: its default is kept). keyup is not
  // stopped; a listener may see a keyup without its keydown, which is harmless. Escape is taken
  // only while the list is open, so a card's own Escape still works with focus on the pill.
  element.addEventListener('keydown', (event) => {
    const escape = event.key === 'Escape' || event.code === 'Escape';
    if (escape && list.hidden) return;
    event.stopPropagation();
    if (escape) {
      event.preventDefault();
      close({ refocus: true });
    }
  });

  element.append(button, list);
  container.append(element);
  return {
    element,
    update,
    destroy() {
      close();
      element.remove();
    },
  };
}
