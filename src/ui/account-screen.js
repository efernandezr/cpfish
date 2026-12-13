import { ACCOUNT_COPY } from './copy.js';
import { createAccountForm } from './account-form.js';

let accountCount = 0;

// The Account card (Plan 4 spec 4.2 and 4.9, mockups 06 and 07): Log in and Register tabs over one
// form, between Start and Pick a team, and the admin and team pages' Log in. The form itself
// (fields, checks, the calls to api.login and api.register) is src/ui/account-form.js, shared with
// step 2 of the first run; this card adds the title, the tabs, Back and Escape. It resolves
// { player } once the server set the session cookie, or null for Back or Escape. loginOnly hides
// the Register tab (the admin page). A taken email on Register moves the card to Log in. config:
// the shared config (accounts, server).
export function showAccountScreen(root, { api, config, supportEmail = null, tab = 'login', loginOnly = false, doc = document }) {
  return new Promise((resolve) => {
    accountCount += 1;
    const id = `account-${accountCount}`;
    const backdrop = doc.createElement('div');
    backdrop.className = 'card-backdrop';
    backdrop.innerHTML = `
      <div class="card account" role="dialog" aria-modal="true" aria-labelledby="${id}-title">
        <h2 class="card__title" id="${id}-title"></h2>
        <div class="board__tabs" role="tablist"></div>
      </div>`;
    const card = backdrop.querySelector('.card');
    backdrop.querySelector('.card__title').textContent = ACCOUNT_COPY.title;

    const tablist = backdrop.querySelector('[role="tablist"]');
    tablist.setAttribute('aria-label', ACCOUNT_COPY.tabsLabel);
    const tabs = (loginOnly ? ['login'] : ['login', 'register']).map((view) => {
      const button = doc.createElement('button');
      button.type = 'button';
      button.className = 'board__tab';
      button.dataset.view = view;
      button.setAttribute('role', 'tab');
      button.textContent = view === 'login' ? ACCOUNT_COPY.logIn : ACCOUNT_COPY.register;
      button.addEventListener('click', () => form.setView(view));
      tablist.append(button);
      return button;
    });
    if (loginOnly) tablist.hidden = true;

    const form = createAccountForm({
      api,
      config,
      supportEmail,
      view: loginOnly ? 'login' : tab,
      loginOnly,
      onDone: (result) => finish(result),
      onViewChange: (view) => {
        for (const button of tabs) button.setAttribute('aria-selected', String(button.dataset.view === view));
      },
      doc,
    });
    card.append(form.element);

    const back = doc.createElement('button');
    back.type = 'button';
    back.className = 'card__button card__button--secondary';
    back.dataset.action = 'back';
    back.textContent = ACCOUNT_COPY.back;
    form.actions.append(back);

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

    back.addEventListener('click', () => finish(null), { once: true });
    doc.addEventListener('keydown', onKeydown);
    root.append(backdrop);
    form.focus();
  });
}
