import { ACCOUNT_COPY, accountPasswordHint, accountPasswordError, accountNameHint, registerNameError, emailLocalError } from './copy.js';
import { createEmailField } from './email-field.js';
import { validLocalPart, validPassword } from '../../shared/accounts.js';
import { cleanName, validName } from '../../shared/names.js';

let accountCount = 0;

// The Account card (Plan 4 spec 4.2 and 4.9, mockups 06 and 07): Log in and Register tabs over one
// form, between Start and Pick a team, and the admin and team pages' Log in. Log in asks the work
// email (the domain fixed beside the field) and the password; Register adds a display name. The
// card checks the fields with the server's own rules, then calls api.login or api.register itself
// and resolves { player } once the server set the session cookie, or null for Back or Escape. A
// refused answer stays on the card with its reason under the field: a taken email, wrong
// credentials, the server out of reach. loginOnly hides the Register tab (the admin page).
// config: the shared config (accounts, server).
export function showAccountScreen(root, { api, config, supportEmail = null, tab = 'login', loginOnly = false, doc = document }) {
  return new Promise((resolve) => {
    accountCount += 1;
    const id = `account-${accountCount}`;
    const { accounts, server } = config;
    const domain = accounts.allowedDomains[0];
    const backdrop = doc.createElement('div');
    backdrop.className = 'card-backdrop';
    backdrop.innerHTML = `
      <form class="card account" role="dialog" aria-modal="true" aria-labelledby="${id}-title" novalidate>
        <h2 class="card__title" id="${id}-title"></h2>
        <div class="board__tabs" role="tablist"></div>
        <label class="register__label" for="${id}-email"></label>
        <div data-slot="email"></div>
        <p class="account__error" data-error="email" role="alert"></p>
        <label class="register__label" for="${id}-password"></label>
        <input class="register__field" id="${id}-password" name="password" type="password" />
        <p class="account__hint" data-hint="password"></p>
        <p class="account__error" data-error="password" role="alert"></p>
        <div data-only="register">
          <label class="register__label" for="${id}-name"></label>
          <input class="register__field" id="${id}-name" name="name" type="text" autocomplete="nickname" spellcheck="false" />
          <p class="account__hint" data-hint="name"></p>
          <p class="account__error" data-error="name" role="alert"></p>
        </div>
        <p class="account__error" data-error="form" role="alert"></p>
        <div class="card__actions">
          <button type="submit" class="card__button"></button>
          <button type="button" class="card__button card__button--secondary" data-action="back"></button>
        </div>
        <p class="account__forgot" data-only="login"></p>
      </form>`;
    const form = backdrop.querySelector('form');
    backdrop.querySelector('.card__title').textContent = ACCOUNT_COPY.title;
    const email = createEmailField({ id: `${id}-email`, accounts, doc });
    backdrop.querySelector('[data-slot="email"]').replaceWith(email.element);
    const [emailLabel, passwordLabel, nameLabel] = backdrop.querySelectorAll('.register__label');
    emailLabel.textContent = ACCOUNT_COPY.emailLabel;
    passwordLabel.textContent = ACCOUNT_COPY.passwordLabel;
    nameLabel.textContent = ACCOUNT_COPY.nameLabel;
    const password = form.elements.password;
    const name = form.elements.name;
    const submit = backdrop.querySelector('[type="submit"]');
    const back = backdrop.querySelector('[data-action="back"]');
    back.textContent = ACCOUNT_COPY.back;
    const errors = Object.fromEntries([...backdrop.querySelectorAll('[data-error]')].map((line) => [line.dataset.error, line]));

    const forgot = backdrop.querySelector('.account__forgot');
    forgot.append(`${ACCOUNT_COPY.forgot} `);
    if (supportEmail) {
      const link = doc.createElement('a');
      link.href = `mailto:${supportEmail}`;
      link.textContent = ACCOUNT_COPY.forgotLink;
      forgot.append(link);
    } else {
      forgot.append(ACCOUNT_COPY.forgotLink);
    }

    const tablist = backdrop.querySelector('[role="tablist"]');
    tablist.setAttribute('aria-label', ACCOUNT_COPY.tabsLabel);
    const tabs = (loginOnly ? ['login'] : ['login', 'register']).map((view) => {
      const button = doc.createElement('button');
      button.type = 'button';
      button.className = 'board__tab';
      button.dataset.view = view;
      button.setAttribute('role', 'tab');
      button.textContent = view === 'login' ? ACCOUNT_COPY.logIn : ACCOUNT_COPY.register;
      button.addEventListener('click', () => show(view));
      tablist.append(button);
      return button;
    });
    if (loginOnly) tablist.hidden = true;

    let current = null;
    let busy = false;

    function clearErrors() {
      for (const line of Object.values(errors)) line.textContent = '';
      email.setInvalid(false);
      password.removeAttribute('aria-invalid');
      name.removeAttribute('aria-invalid');
    }

    function show(view) {
      current = view;
      for (const button of tabs) button.setAttribute('aria-selected', String(button.dataset.view === view));
      for (const part of backdrop.querySelectorAll('[data-only]')) part.hidden = part.dataset.only !== view;
      const registering = view === 'register';
      password.autocomplete = registering ? 'new-password' : 'current-password';
      backdrop.querySelector('[data-hint="password"]').textContent = registering ? accountPasswordHint(accounts.passwordMin, accounts.passwordMax) : '';
      backdrop.querySelector('[data-hint="name"]').textContent = accountNameHint(server.nameMax);
      submit.textContent = registering ? ACCOUNT_COPY.continue : ACCOUNT_COPY.logIn;
      clearErrors();
      email.focus();
    }

    function refuse(field, message) {
      errors[field].textContent = message;
      if (field === 'email') {
        email.setInvalid(true);
        email.focus();
      } else if (field === 'password' || field === 'name') {
        const input = field === 'password' ? password : name;
        input.setAttribute('aria-invalid', 'true');
        input.focus();
      }
    }

    function finish(result) {
      doc.removeEventListener('keydown', onKeydown);
      backdrop.remove();
      resolve(result);
    }

    function onKeydown(event) {
      if (event.code !== 'Escape') return;
      // The tank's own Escape (pause) must not see this one.
      event.stopPropagation();
      finish(null);
    }

    async function onSubmit(event) {
      event.preventDefault();
      if (busy) return;
      clearErrors();
      const registering = current === 'register';
      if (!validLocalPart(email.local())) return refuse('email', emailLocalError(domain));
      if (registering && !validPassword(password.value, { accounts })) return refuse('password', accountPasswordError(accounts.passwordMin, accounts.passwordMax));
      if (!registering && password.value.length === 0) return refuse('password', ACCOUNT_COPY.credentials);
      const clean = cleanName(name.value);
      if (registering && !validName(clean, { server })) return refuse('name', registerNameError(server.nameMax));
      busy = true;
      submit.disabled = true;
      const answer = registering
        ? await api.register({ email: email.email(), password: password.value, name: clean })
        : await api.login({ email: email.email(), password: password.value });
      busy = false;
      submit.disabled = false;
      if (!backdrop.isConnected) return;
      if ((answer.status === 200 || answer.status === 201) && answer.body?.player) return finish({ player: answer.body.player });
      const code = answer.body?.error;
      if (code === 'email-taken') return refuse('email', ACCOUNT_COPY.emailTaken);
      if (code === 'email') return refuse('email', emailLocalError(domain));
      if (code === 'password') return refuse('password', accountPasswordError(accounts.passwordMin, accounts.passwordMax));
      if (code === 'name') return refuse('name', registerNameError(server.nameMax));
      if (code === 'credentials') return refuse('password', ACCOUNT_COPY.credentials);
      return refuse('form', ACCOUNT_COPY.offline);
    }

    form.addEventListener('submit', onSubmit);
    back.addEventListener('click', () => finish(null), { once: true });
    doc.addEventListener('keydown', onKeydown);
    root.append(backdrop);
    show(loginOnly ? 'login' : tab);
  });
}
