import { FIRST_RUN_COPY, LANGUAGE_COPY, TITLE_COPY } from './copy.js';
import { FIRST_RUN_STEPS } from '../game/first-run.js';
import { teamTile } from './team-icons.js';

let welcomeCount = 0;

// Step 1, Welcome (onboarding spec 4.3): the goal in one sentence, the language buttons in config
// order with the current one pressed, Start, and "I already have a player: Log in". With an
// invite (invited: the preview's team) the team's tile and name sit above the goal. Resolves
// { action: 'start' }, { action: 'login' } or { action: 'language', code } (a different language;
// the caller switches it, which reloads). The current language resolves nothing. Escape is
// ignored (the shell gets no handler). languages: config.languages (its supported list, in order).
// logoUrl defaults to the game's name art, the one the title screen shows.
export function showWelcome(shell, { current, languages, invited = null, config, logoUrl = config.brand.gameLogo, doc = document }) {
  return new Promise((resolve) => {
    welcomeCount += 1;
    const id = `first-run-welcome-${welcomeCount}`;
    const node = doc.createElement('div');
    node.className = 'first-run__step first-run__welcome';

    if (logoUrl) {
      const logo = doc.createElement('img');
      logo.className = 'first-run__logo';
      logo.setAttribute('src', logoUrl);
      logo.setAttribute('alt', TITLE_COPY.logoAlt);
      node.append(logo);
    }

    if (invited) {
      const invite = doc.createElement('div');
      invite.className = 'first-run__invited';
      const line = doc.createElement('p');
      line.className = 'first-run__lead';
      line.id = `${id}-lead`;
      line.textContent = FIRST_RUN_COPY.welcome.invited(invited);
      invite.append(teamTile(invited, 56, { tileInk: config.teams.tileInk, doc }), line);
      node.append(invite);
    }

    const goal = doc.createElement('p');
    goal.className = 'first-run__lead';
    goal.id = `${id}-goal`;
    goal.textContent = FIRST_RUN_COPY.welcome.goal;
    node.append(goal);

    const group = doc.createElement('div');
    group.className = 'first-run__languages';
    group.setAttribute('role', 'group');
    const label = doc.createElement('p');
    label.className = 'first-run__label';
    label.id = `${id}-language`;
    label.textContent = FIRST_RUN_COPY.welcome.language;
    group.setAttribute('aria-labelledby', label.id);
    for (const code of languages.supported) {
      const button = doc.createElement('button');
      button.type = 'button';
      button.className = 'first-run__language';
      button.dataset.code = code;
      button.textContent = LANGUAGE_COPY.names[code] ?? code;
      button.setAttribute('aria-pressed', code === current ? 'true' : 'false');
      button.addEventListener('click', () => {
        if (code !== current) finish({ action: 'language', code });
      });
      group.append(button);
    }
    node.append(label, group);

    const start = doc.createElement('button');
    start.type = 'button';
    start.className = 'card__button first-run__start';
    start.dataset.action = 'start';
    start.textContent = FIRST_RUN_COPY.welcome.start;
    start.addEventListener('click', () => finish({ action: 'start' }));
    node.append(start);

    const already = doc.createElement('p');
    already.className = 'first-run__already';
    const logIn = doc.createElement('button');
    logIn.type = 'button';
    logIn.className = 'first-run__link';
    logIn.dataset.action = 'login';
    logIn.textContent = FIRST_RUN_COPY.welcome.logIn;
    logIn.addEventListener('click', () => finish({ action: 'login' }));
    already.append(`${FIRST_RUN_COPY.welcome.already} `, logIn);
    node.append(already);

    let done = false;
    function finish(result) {
      if (done) return;
      done = true;
      resolve(result);
    }

    shell.show({ step: FIRST_RUN_STEPS.welcome, node, focus: start, labelledBy: invited ? `${id}-lead ${id}-goal` : `${id}-goal`, onEscape: null });
  });
}
