import { FIRST_RUN_COPY, LANGUAGE_COPY, TITLE_COPY } from './copy.js';
import { FIRST_RUN_STEPS } from '../game/first-run.js';
import { teamTile } from './team-icons.js';

let welcomeCount = 0;

// Step 1, Welcome (onboarding spec 4.3): the goal in one sentence, the language buttons in config
// order with the current one pressed, Start, and "I already have a player: Log in". With an
// invite (invited: the preview's team) the team's tile and name sit above the goal. Resolves
// { action: 'start' } or { action: 'login' }. A different language calls onLanguage(code) and the
// step stays open: the caller switches the language live (src/ui/language-switch.js), and the
// shell's language listener calls this step's relabel, which redraws the words in place and moves
// the pressed button; the focus stays on the button picked (Task 11b). The current language does
// nothing. Escape is ignored (the shell gets no handler). languages: config.languages (its
// supported list, in order). logoUrl defaults to the game's name art, the one the title shows.
export function showWelcome(shell, { current, languages, invited = null, config, logoUrl = config.brand.gameLogo, onLanguage = () => {}, doc = document }) {
  return new Promise((resolve) => {
    welcomeCount += 1;
    const id = `first-run-welcome-${welcomeCount}`;
    const node = doc.createElement('div');
    node.className = 'first-run__step first-run__welcome';

    let logo = null;
    if (logoUrl) {
      logo = doc.createElement('img');
      logo.className = 'first-run__logo';
      logo.setAttribute('src', logoUrl);
      node.append(logo);
    }

    let inviteLine = null;
    if (invited) {
      const invite = doc.createElement('div');
      invite.className = 'first-run__invited';
      inviteLine = doc.createElement('p');
      inviteLine.className = 'first-run__lead';
      inviteLine.id = `${id}-lead`;
      invite.append(teamTile(invited, 56, { tileInk: config.teams.tileInk, doc }), inviteLine);
      node.append(invite);
    }

    const goal = doc.createElement('p');
    goal.className = 'first-run__lead';
    goal.id = `${id}-goal`;
    node.append(goal);

    const group = doc.createElement('div');
    group.className = 'first-run__languages';
    group.setAttribute('role', 'group');
    const label = doc.createElement('p');
    label.className = 'first-run__label';
    label.id = `${id}-language`;
    group.setAttribute('aria-labelledby', label.id);
    for (const code of languages.supported) {
      const button = doc.createElement('button');
      button.type = 'button';
      button.className = 'first-run__language';
      button.dataset.code = code;
      button.textContent = LANGUAGE_COPY.names[code] ?? code;
      button.addEventListener('click', () => {
        if (!done && code !== current) onLanguage(code);
      });
      group.append(button);
    }
    node.append(label, group);

    const start = doc.createElement('button');
    start.type = 'button';
    start.className = 'card__button first-run__start';
    start.dataset.action = 'start';
    start.addEventListener('click', () => finish({ action: 'start' }));
    node.append(start);

    const already = doc.createElement('p');
    already.className = 'first-run__already';
    const logIn = doc.createElement('button');
    logIn.type = 'button';
    logIn.className = 'first-run__link';
    logIn.dataset.action = 'login';
    logIn.addEventListener('click', () => finish({ action: 'login' }));
    node.append(already);

    // Every word, and the pressed language, for the language in force.
    function relabel(code = current) {
      current = code;
      logo?.setAttribute('alt', TITLE_COPY.logoAlt);
      if (inviteLine) inviteLine.textContent = FIRST_RUN_COPY.welcome.invited(invited);
      goal.textContent = FIRST_RUN_COPY.welcome.goal;
      label.textContent = FIRST_RUN_COPY.welcome.language;
      for (const button of group.children) button.setAttribute('aria-pressed', button.dataset.code === current ? 'true' : 'false');
      start.textContent = FIRST_RUN_COPY.welcome.start;
      logIn.textContent = FIRST_RUN_COPY.welcome.logIn;
      already.replaceChildren(`${FIRST_RUN_COPY.welcome.already} `, logIn);
    }
    relabel();

    let done = false;
    function finish(result) {
      if (done) return;
      done = true;
      resolve(result);
    }

    shell.show({ step: FIRST_RUN_STEPS.welcome, node, focus: start, labelledBy: invited ? `${id}-lead ${id}-goal` : `${id}-goal`, onEscape: null, relabel });
  });
}
