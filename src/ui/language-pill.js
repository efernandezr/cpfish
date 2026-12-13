import { LANGUAGE_COPY } from './copy.js';

// The language pill (onboarding spec): a button naming the current language; a click opens a list
// of the supported languages (config order, the current one marked aria-current). A pick of
// another language calls onPick(code) once; the current one or Escape just closes the list.
// Escape stops here, so it never reaches the title's or a card's own key handling. Language names
// are literal, the same in every language (no flags).
export function createLanguagePill(container, { current, languages, onPick, doc = document }) {
  const element = doc.createElement('div');
  element.className = 'language';

  const button = doc.createElement('button');
  button.type = 'button';
  button.className = 'language__button';
  button.textContent = LANGUAGE_COPY.names[current] ?? current;
  button.setAttribute('aria-label', LANGUAGE_COPY.pill(LANGUAGE_COPY.names[current] ?? current));
  button.setAttribute('aria-haspopup', 'true');
  button.setAttribute('aria-expanded', 'false');

  const list = doc.createElement('div');
  list.className = 'language__list';
  list.setAttribute('role', 'group');
  list.setAttribute('aria-label', LANGUAGE_COPY.label);
  list.hidden = true;
  for (const code of languages) {
    const option = doc.createElement('button');
    option.type = 'button';
    option.className = 'language__option';
    option.dataset.code = code;
    option.textContent = LANGUAGE_COPY.names[code] ?? code;
    if (code === current) option.setAttribute('aria-current', 'true');
    option.addEventListener('click', () => {
      close();
      if (code !== current) onPick(code);
    });
    list.append(option);
  }

  function open() {
    list.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    list.querySelector('[aria-current]')?.focus();
  }

  function close({ refocus = false } = {}) {
    list.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    if (refocus) button.focus();
  }

  button.addEventListener('click', () => (list.hidden ? open() : close()));
  // Keys typed inside the pill belong to the pill: the title menu and the cards listen on the
  // document and must not act on them.
  element.addEventListener('keydown', (event) => {
    event.stopPropagation();
    if (event.key === 'Escape' || event.code === 'Escape') {
      event.preventDefault();
      close({ refocus: true });
    }
  });

  element.append(button, list);
  container.append(element);
  return {
    element,
    destroy() {
      element.remove();
    },
  };
}
