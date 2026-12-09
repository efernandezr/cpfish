import { SHARE_COPY } from './copy.js';

// The Share buttons' two helpers (Plan 4 spec 4.4). copyText puts text on the clipboard with
// navigator.clipboard.writeText, or, where that is missing or refused (an http page, an old
// browser), selects it in a hidden field and runs the copy command; it resolves true when either
// worked. showCopied shows the HUD's "Copied" toast in root for ms milliseconds.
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

export function showCopied(root, { ms, doc = document, setTimer = setTimeout } = {}) {
  const toast = doc.createElement('div');
  toast.className = 'copied-toast';
  toast.setAttribute('role', 'status');
  toast.textContent = SHARE_COPY.copied;
  root.append(toast);
  setTimer(() => toast.remove(), ms);
  return toast;
}

// The link icon on the Share buttons and the title's Share item (the design review's drawing).
export const LINK_ICON =
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>';
