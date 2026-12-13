import { ACCOUNT_COPY, FIRST_RUN_COPY } from './copy.js';
import { FIRST_RUN_STEPS } from '../game/first-run.js';
import { createAccountForm } from './account-form.js';

let youCount = 0;

// Step 2, You (onboarding spec 4.3): "Who is diving?" over the Account form (src/ui/account-form.js,
// the same fields, checks and server codes as the Account card), the register view by default
// (name, work email, password, Create my player) with "Already played? Log in" under it. Resolves
// { player } once the server made or found the player, or { back: true, draft } for Back and
// Escape, where draft is the name and the email's local part (never the password) for the next
// visit. view: 'register' or 'login'; draft: what a Back kept. config: the shared config. A
// language change redraws the words in place through the shell; the typed values stay (Task 11b).
export function showYou(shell, { api, config, supportEmail = null, view = 'register', draft = null, doc = document }) {
  return new Promise((resolve) => {
    youCount += 1;
    const id = `first-run-you-${youCount}`;
    const node = doc.createElement('div');
    node.className = 'first-run__step first-run__you';
    const title = doc.createElement('h2');
    title.className = 'card__title first-run__title';
    title.id = `${id}-title`;

    const already = doc.createElement('p');
    already.className = 'first-run__already';
    const logIn = doc.createElement('button');
    logIn.type = 'button';
    logIn.className = 'first-run__link';
    logIn.dataset.action = 'login';

    let done = false;
    function finish(result) {
      if (done) return;
      done = true;
      resolve(result);
    }

    const form = createAccountForm({
      api,
      config,
      supportEmail,
      view,
      onDone: (result) => finish(result),
      onViewChange: (next) => {
        already.hidden = next === 'login';
      },
      doc,
    });
    if (draft) form.restore(draft);

    const back = doc.createElement('button');
    back.type = 'button';
    back.className = 'card__button card__button--secondary';
    back.dataset.action = 'back';
    form.actions.prepend(back);
    const goBack = () => finish({ back: true, draft: form.values() });
    back.addEventListener('click', goBack);
    logIn.addEventListener('click', () => form.setView('login'));

    function relabel() {
      title.textContent = ACCOUNT_COPY.title;
      logIn.textContent = FIRST_RUN_COPY.you.logIn;
      already.replaceChildren(`${FIRST_RUN_COPY.you.already} `, logIn);
      back.textContent = ACCOUNT_COPY.back;
      form.relabel();
    }
    relabel();

    node.append(title, form.element, already);
    shell.show({ step: FIRST_RUN_STEPS.you, node, focus: form, labelledBy: title.id, onEscape: goBack, relabel });
  });
}
