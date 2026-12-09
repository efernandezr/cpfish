import { localPartOf, fullEmail } from '../../shared/accounts.js';
import { emailSuffix } from './copy.js';

// An email field with the domain locked (Plan 4 spec 4.2): a text input for the part before the
// @ and the fixed suffix beside it, inside one white field. Anything from an @ on is dropped as
// the player types; email() is the full address the client sends ('' while empty). Used by the
// Account card and the admin page (captain email, player email). accounts: config.accounts.
export function createEmailField({ id, value = '', accounts, doc = document }) {
  const domain = accounts.allowedDomains[0];
  const element = doc.createElement('div');
  element.className = 'email-field';
  const input = doc.createElement('input');
  input.className = 'email-field__input';
  input.id = id;
  input.type = 'text';
  input.autocomplete = 'username';
  input.spellcheck = false;
  input.setAttribute('autocapitalize', 'none');
  input.value = localPartOf(value);
  const suffix = doc.createElement('span');
  suffix.className = 'email-field__suffix';
  suffix.textContent = emailSuffix(domain);
  input.setAttribute('aria-describedby', `${id}-suffix`);
  suffix.id = `${id}-suffix`;
  element.append(input, suffix);

  input.addEventListener('input', () => {
    const local = localPartOf(input.value);
    if (local !== input.value) input.value = local;
  });

  return {
    element,
    input,
    local: () => localPartOf(input.value),
    email: () => (localPartOf(input.value) ? fullEmail(input.value, { accounts }) : ''),
    setValue(next) {
      input.value = localPartOf(next);
    },
    setInvalid(invalid) {
      element.classList.toggle('is-invalid', invalid);
      if (invalid) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    },
    focus: () => input.focus(),
  };
}
