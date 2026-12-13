import { FIRST_RUN_COPY, INVITE_COPY } from './copy.js';
import { FIRST_RUN_STEPS } from '../game/first-run.js';
import { createTeamList } from './team-list.js';
import { showTeamCreate } from './team-create.js';

let teamStepCount = 0;

// Step 3, Team (onboarding spec 4.3): "Join your team" over the team list (src/ui/team-list.js, the
// same rows and Join as Pick a team) with the teams that have room first, no Finished column and
// the members read "7 of 20 members", then "Your team is not here? + Create a new team" and the
// line that the team can change later. Create a new team opens the create card over the step; the
// team made there resolves the step, its Back returns to the list. Resolves { team } (null when the
// server says the player is in one already: the caller asks `me` again) or { back: true } for
// Back and Escape. note: 'full' or 'unknown' puts the invite card's line above the list (an
// invite that could not be used). done: steps drawn as done on the progress line.
// teams: config.teams; maxMembers: the settings' cap from `me`. A language change redraws the words
// in place through the shell; the list keeps its rows and its search (Task 11b).
export function showTeamStep(shell, { api, teams, maxMembers, note = null, done = [], doc = document }) {
  return new Promise((resolve) => {
    teamStepCount += 1;
    const id = `first-run-team-${teamStepCount}`;
    const node = doc.createElement('div');
    node.className = 'first-run__step first-run__team';
    const title = doc.createElement('h2');
    title.className = 'card__title first-run__title';
    title.id = `${id}-title`;
    const lede = doc.createElement('p');
    lede.className = 'first-run__lead first-run__lede';
    node.append(title, lede);

    let noteLine = null;
    if (note === 'full' || note === 'unknown') {
      noteLine = doc.createElement('p');
      noteLine.className = 'first-run__note';
      noteLine.setAttribute('role', 'status');
      node.append(noteLine);
    }

    let finished = false;
    function finish(result) {
      if (finished) return;
      finished = true;
      resolve(result);
    }

    let creating = false;
    const list = createTeamList({
      api,
      teams,
      maxMembers,
      finished: false,
      order: 'room-first',
      membersText: (members, max) => INVITE_COPY.members(members, max),
      searchPlaceholder: FIRST_RUN_COPY.team.search,
      createPrompt: FIRST_RUN_COPY.team.notHere,
      createLabel: FIRST_RUN_COPY.team.create,
      showCount: false,
      onJoined: (result) => finish(result),
      onCreate: () => openCreate(),
      doc,
    });
    list.create.classList.add('card__button--secondary');

    const later = doc.createElement('p');
    later.className = 'first-run__already';
    const back = doc.createElement('button');
    back.type = 'button';
    back.className = 'card__button card__button--secondary first-run__back';
    back.dataset.action = 'back';
    back.addEventListener('click', () => finish({ back: true }));
    node.append(list.element, later, back);

    function relabel() {
      title.textContent = FIRST_RUN_COPY.team.title;
      lede.textContent = FIRST_RUN_COPY.team.lede;
      if (noteLine) noteLine.textContent = note === 'full' ? INVITE_COPY.full : INVITE_COPY.unknown;
      later.textContent = FIRST_RUN_COPY.team.later;
      back.textContent = FIRST_RUN_COPY.team.back;
    }
    relabel();

    // The create card is a sibling of the layer in the shell's root; the shell ignores Escape
    // while it is up, and its Back brings the list back.
    async function openCreate() {
      if (creating || finished) return;
      creating = true;
      const made = await showTeamCreate(shell.layer.parentNode, { api, teams, doc });
      creating = false;
      if (made) return finish(made);
      list.create.focus();
    }

    const relabelStep = () => {
      relabel();
      list.relabel({ searchPlaceholder: FIRST_RUN_COPY.team.search, createPrompt: FIRST_RUN_COPY.team.notHere, createLabel: FIRST_RUN_COPY.team.create });
    };
    shell.show({ step: FIRST_RUN_STEPS.team, node, focus: list, labelledBy: title.id, onEscape: () => finish({ back: true }), done, relabel: relabelStep });
    list.load().then(() => {
      // The rows arrived: the search box or the first Join takes the focus, unless the player
      // already moved to something of their own.
      if (finished) return;
      const active = doc.activeElement;
      if (!active || active === doc.body || active === list.create) list.focus();
    });
  });
}
