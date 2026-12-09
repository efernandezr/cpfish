// A centered card with a title, a few lines and one or more buttons (how to play, pause, end).
// A card gives its buttons either as `button` (with an optional `secondaryButton`), which
// resolve 'primary' and 'secondary', or as a `buttons` list of { id, label }, which resolves
// that id. Buttons render in order, the first is focused, and Escape (with closeOnEscape)
// resolves like the first button. A card may also carry `logos: [{ src, alt }]`, rendered as
// a footer after the actions (the End card only; other cards stay functional screens), and a
// figure (a DOM node, the keyboard picture on How to play and Pause) between the title and the
// body; a card with a figure is laid out in two columns on wide screens (styles.css). A `status`
// node (the End card's scoreboard line, Plan 3) goes after the lines; its owner updates it while
// the card is open. A button in `buttons` may carry an `icon` (SVG markup from the game's own
// code, never from the server) before its label, and `stay: true` (Plan 4, the End card's Share):
// a click then calls onAction(id) and the card stays open.
let cardCount = 0;

export function showCard(
  root,
  { title, lines, button, secondaryButton, buttons, logos, figure, status },
  { doc = document, closeOnEscape = false, onAction = () => {} } = {},
) {
  return new Promise((resolve) => {
    cardCount += 1;
    const titleId = `card-title-${cardCount}`;
    const backdrop = doc.createElement('div');
    backdrop.className = 'card-backdrop';
    backdrop.innerHTML = `
      <div class="card" role="dialog" aria-modal="true" aria-labelledby="${titleId}">
        <h2 class="card__title" id="${titleId}"></h2>
        <div class="card__body"></div>
        <div class="card__actions"></div>
      </div>`;
    backdrop.querySelector('.card__title').textContent = title;
    const body = backdrop.querySelector('.card__body');
    if (figure) {
      const holder = doc.createElement('div');
      holder.className = 'card__figure';
      holder.append(figure);
      body.before(holder);
      backdrop.querySelector('.card').classList.add('card--figure');
    }
    for (const line of lines) {
      const paragraph = doc.createElement('p');
      paragraph.textContent = line;
      body.append(paragraph);
    }
    if (status) body.append(status);
    const actions = backdrop.querySelector('.card__actions');
    const list = buttons ?? [
      { id: 'primary', label: button },
      ...(secondaryButton ? [{ id: 'secondary', label: secondaryButton }] : []),
    ];

    function finish(id) {
      if (closeOnEscape) doc.removeEventListener('keydown', onKeydown);
      backdrop.remove();
      resolve(id);
    }
    function onKeydown(event) {
      if (event.code !== 'Escape') return;
      // Without this, the same Escape keeps bubbling to window, where input.js's own keydown
      // listener sees it too. By the time it gets there the card has already resolved and the
      // flow is back to playing, so a second Pause card opens right after this one closes. The
      // music gesture listener on window is in the capture phase, which already ran before this
      // listener fired, so stopping the bubble here never hides the key from it.
      event.stopPropagation();
      finish(list[0].id);
    }

    const elements = list.map(({ id, label, icon, stay }, index) => {
      const el = doc.createElement('button');
      el.type = 'button';
      el.className = index === 0 ? 'card__button' : 'card__button card__button--secondary';
      el.dataset.id = id;
      el.textContent = label;
      if (icon) {
        el.classList.add('card__button--icon');
        el.insertAdjacentHTML('afterbegin', icon);
      }
      if (stay) el.addEventListener('click', () => onAction(id));
      else el.addEventListener('click', () => finish(id), { once: true });
      actions.append(el);
      return el;
    });

    if (logos) {
      const footer = doc.createElement('footer');
      footer.className = 'card__footer';
      for (const { src, alt } of logos) {
        const img = doc.createElement('img');
        img.className = 'card__logo';
        img.setAttribute('src', src);
        img.setAttribute('alt', alt);
        footer.append(img);
      }
      backdrop.querySelector('.card').append(footer);
    }

    if (closeOnEscape) doc.addEventListener('keydown', onKeydown);
    root.append(backdrop);
    elements[0].focus();
  });
}
