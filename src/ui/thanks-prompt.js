// The Write pill (thank-you board): a glass pill bottom center that invites the player to leave a
// note while the sub is near the board. The game shows and hides it by distance and opens the card
// on Enter or a click (src/game/game.js). Hidden by default; relabel() rereads the words after a
// language change.
//
// createThanksPrompt(root, { onWrite }) returns { show(), hide(), relabel(), visible() }.
import { THANKS_COPY } from './copy.js';

export function createThanksPrompt(root, { onWrite }, { doc = document } = {}) {
  const pill = doc.createElement('div');
  pill.className = 'thanks-prompt';
  pill.hidden = true;
  const text = doc.createElement('span');
  text.className = 'thanks-prompt__text';
  text.setAttribute('role', 'status');
  const button = doc.createElement('button');
  button.type = 'button';
  button.className = 'thanks-prompt__button';
  const label = doc.createElement('span');
  const key = doc.createElement('kbd');
  key.className = 'thanks-prompt__key';
  key.setAttribute('aria-hidden', 'true');
  key.textContent = 'Enter';
  button.append(label, key);
  button.addEventListener('click', () => onWrite());
  pill.append(text, button);
  root.append(pill);

  function relabel() {
    text.textContent = THANKS_COPY.prompt;
    label.textContent = THANKS_COPY.write;
  }
  relabel();

  return {
    show() {
      if (pill.hidden) pill.hidden = false;
    },
    hide() {
      if (!pill.hidden) pill.hidden = true;
    },
    relabel,
    visible() {
      return !pill.hidden;
    },
  };
}
