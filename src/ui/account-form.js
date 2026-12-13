import { ACCOUNT_COPY, accountPasswordHint, accountPasswordError, accountNameHint, registerNameError, emailLocalError } from './copy.js';
import { createEmailField } from './email-field.js';
import { validLocalPart, validPassword } from '../../shared/accounts.js';
import { cleanName, validName } from '../../shared/names.js';

let formCount = 0;

// The Account form (Plan 4 spec 4.2 and 4.9, onboarding spec 4.3): the fields, the hints, the
// errors, the submit button and the forgot line, shared by the Account card (src/ui/account-screen.js)
// and step 2 of the first run (src/ui/first-run-you.js). The register view asks the name, the work
// email (the domain fixed beside the field) and the password, in that order; the login view asks
// the email and the password. The form checks the fields with the server's own rules, then calls
// api.login or api.register itself and calls onDone({ player }) once the server set the session
// cookie. A refused answer stays on the form with its reason under the field. A taken email moves
// to the login view with the email kept and says so (the player made it earlier; type its
// password). loginOnly pins the login view (the admin page). onViewChange(view) tells a wrapper
// that owns tabs. The submit sits in .card__actions (`actions`), where a wrapper adds its Back.
// config: the shared config (accounts, server). relabel() redraws every word, an error on show
// too, in the language in force; the typed values, the view and the focus stay (a language
// change, Task 11b).
export function createAccountForm({ api, config, supportEmail = null, view = 'register', loginOnly = false, onDone, onViewChange = null, doc = document }) {
  formCount += 1;
  const id = `account-form-${formCount}`;
  const { accounts, server } = config;
  const domain = accounts.allowedDomains[0];
  const form = doc.createElement('form');
  form.className = 'account__form';
  form.setAttribute('novalidate', '');
  form.innerHTML = `
    <div data-only="register">
      <label class="register__label" for="${id}-name"></label>
      <input class="register__field" id="${id}-name" name="name" type="text" autocomplete="nickname" spellcheck="false" />
      <p class="account__hint" data-hint="name"></p>
      <p class="account__error" data-error="name" role="alert"></p>
    </div>
    <label class="register__label" for="${id}-email"></label>
    <div data-slot="email"></div>
    <p class="account__error" data-error="email" role="alert"></p>
    <label class="register__label" for="${id}-password"></label>
    <input class="register__field" id="${id}-password" name="password" type="password" />
    <p class="account__hint" data-hint="password"></p>
    <p class="account__error" data-error="password" role="alert"></p>
    <p class="account__error" data-error="form" role="alert"></p>
    <div class="card__actions">
      <button type="submit" class="card__button"></button>
    </div>
    <p class="account__forgot" data-only="login"></p>`;
  const email = createEmailField({ id: `${id}-email`, accounts, doc });
  form.querySelector('[data-slot="email"]').replaceWith(email.element);
  const [nameLabel, emailLabel, passwordLabel] = form.querySelectorAll('.register__label');
  const password = form.elements.password;
  const name = form.elements.name;
  const submit = form.querySelector('[type="submit"]');
  const actions = form.querySelector('.card__actions');
  const errors = Object.fromEntries([...form.querySelectorAll('[data-error]')].map((line) => [line.dataset.error, line]));

  const forgot = form.querySelector('.account__forgot');

  let current = null;
  let busy = false;
  // Each error on show, as a function that words it, so relabel can say it again.
  const errorWords = {};

  function say(field, read) {
    errorWords[field] = read;
    errors[field].textContent = read();
  }

  function clearErrors() {
    for (const field of Object.keys(errors)) {
      errors[field].textContent = '';
      delete errorWords[field];
    }
    email.setInvalid(false);
    password.removeAttribute('aria-invalid');
    name.removeAttribute('aria-invalid');
  }

  function apply(next) {
    current = loginOnly ? 'login' : next;
    for (const part of form.querySelectorAll('[data-only]')) part.hidden = part.dataset.only !== current;
    password.autocomplete = current === 'register' ? 'new-password' : 'current-password';
    words();
    clearErrors();
    onViewChange?.(current);
  }

  // The words of the view on show.
  function words() {
    const registering = current === 'register';
    nameLabel.textContent = ACCOUNT_COPY.nameLabel;
    emailLabel.textContent = ACCOUNT_COPY.emailLabel;
    passwordLabel.textContent = ACCOUNT_COPY.passwordLabel;
    form.querySelector('[data-hint="password"]').textContent = registering ? accountPasswordHint(accounts.passwordMin, accounts.passwordMax) : '';
    form.querySelector('[data-hint="name"]').textContent = accountNameHint(server.nameMax);
    submit.textContent = registering ? ACCOUNT_COPY.continue : ACCOUNT_COPY.logIn;
    forgot.replaceChildren(`${ACCOUNT_COPY.forgot} `);
    if (supportEmail) {
      const link = doc.createElement('a');
      link.href = `mailto:${supportEmail}`;
      link.textContent = ACCOUNT_COPY.forgotLink;
      forgot.append(link);
    } else {
      forgot.append(ACCOUNT_COPY.forgotLink);
    }
  }

  function relabel() {
    words();
    for (const [field, read] of Object.entries(errorWords)) errors[field].textContent = read();
  }

  function focus() {
    if (current === 'register') name.focus();
    else email.focus();
  }

  function setView(next, { email: kept } = {}) {
    if (kept !== undefined) email.setValue(kept);
    apply(next);
    focus();
  }

  // read: a function that words the reason.
  function refuse(field, read) {
    say(field, read);
    if (field === 'email') {
      email.setInvalid(true);
      email.focus();
    } else if (field === 'password' || field === 'name') {
      const input = field === 'password' ? password : name;
      input.setAttribute('aria-invalid', 'true');
      input.focus();
    }
  }

  async function onSubmit(event) {
    event.preventDefault();
    if (busy) return;
    clearErrors();
    const registering = current === 'register';
    const clean = cleanName(name.value);
    if (registering && !validName(clean, { server })) return refuse('name', () => registerNameError(server.nameMax));
    if (!validLocalPart(email.local())) return refuse('email', () => emailLocalError(domain));
    if (registering && !validPassword(password.value, { accounts })) return refuse('password', () => accountPasswordError(accounts.passwordMin, accounts.passwordMax));
    if (!registering && password.value.length === 0) return refuse('password', () => ACCOUNT_COPY.credentials);
    busy = true;
    submit.disabled = true;
    const answer = registering
      ? await api.register({ email: email.email(), password: password.value, name: clean })
      : await api.login({ email: email.email(), password: password.value });
    busy = false;
    submit.disabled = false;
    if (!form.isConnected) return;
    if ((answer.status === 200 || answer.status === 201) && answer.body?.player) return onDone({ player: answer.body.player });
    const code = answer.body?.error;
    if (code === 'email-taken') {
      // P17: the email already has a player, so the form turns into Log in with the email kept
      // and the new password the player made up cleared.
      password.value = '';
      setView('login', { email: email.email() });
      // Guidance, not an error: the line shows under the email but the field stays valid.
      say('email', () => ACCOUNT_COPY.emailTaken);
      password.focus();
      return;
    }
    if (code === 'email') return refuse('email', () => emailLocalError(domain));
    if (code === 'password') return refuse('password', () => accountPasswordError(accounts.passwordMin, accounts.passwordMax));
    if (code === 'name') return refuse('name', () => registerNameError(server.nameMax));
    if (code === 'credentials') return refuse('password', () => ACCOUNT_COPY.credentials);
    return refuse('form', () => ACCOUNT_COPY.offline);
  }

  form.addEventListener('submit', onSubmit);
  apply(view);

  return {
    element: form,
    actions,
    setView,
    relabel,
    // What a Back keeps for the next visit: the name and the part before the @. Never the password.
    values: () => ({ name: name.value, local: email.local() }),
    restore({ name: savedName = '', local = '' } = {}) {
      name.value = savedName;
      email.setValue(local);
    },
    focus,
  };
}
