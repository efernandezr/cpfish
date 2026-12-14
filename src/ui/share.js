// The Share buttons' two helpers (Plan 4 spec 4.4). copyText puts text on the clipboard with
// navigator.clipboard.writeText, or, where that is missing or refused (an http page, an old
// browser), selects it in a hidden field and runs the copy command; it resolves true when either
// worked. flashCopied (below) answers on the pressed button.
export async function copyText(text, { clipboard = globalThis.navigator?.clipboard, doc = document } = {}) {
  try {
    if (clipboard?.writeText) {
      await clipboard.writeText(text);
      return true;
    }
  } catch {
    // Refused: try the hidden field below.
  }
  const field = doc.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.className = 'share-field';
  doc.body.append(field);
  field.select();
  let copied = false;
  try {
    copied = doc.execCommand?.('copy') === true;
  } catch {
    copied = false;
  }
  field.remove();
  return copied;
}

// The answer to a copy, on the button that was pressed (option B, 2026-12-14): a green layer over
// the button reads label with a check for ms milliseconds, then goes; a second press restarts the
// time. detail, when given, is a small glass tag above the button's right edge (the title's
// Share shows the address there). The layer is a status, so a screen reader hears the label.
// The button keeps its own content under the layer. Returns the layer.
const timers = new WeakMap();

export function flashCopied(button, { label, detail = null, ms, doc = document, setTimer = setTimeout, clearTimer = clearTimeout }) {
  clearTimer(timers.get(button));
  button.querySelector(':scope > .copied-flash')?.remove();
  button.querySelector(':scope > .copied-flash__detail')?.remove();
  const flash = doc.createElement('span');
  flash.className = 'copied-flash';
  flash.setAttribute('role', 'status');
  flash.innerHTML = CHECK_ICON;
  flash.append(label);
  button.append(flash);
  if (detail) {
    const tag = doc.createElement('span');
    tag.className = 'copied-flash__detail';
    tag.setAttribute('aria-hidden', 'true');
    tag.textContent = detail;
    button.append(tag);
  }
  button.classList.add('is-copied');
  timers.set(
    button,
    setTimer(() => {
      button.classList.remove('is-copied');
      button.querySelector(':scope > .copied-flash')?.remove();
      button.querySelector(':scope > .copied-flash__detail')?.remove();
      timers.delete(button);
    }, ms),
  );
  return flash;
}

const CHECK_ICON =
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

// The link icon on the Share buttons and the title's Share item (the design review's drawing).
export const LINK_ICON =
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>';
