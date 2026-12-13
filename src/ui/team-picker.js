import { PICK_COPY } from './copy.js';
import { createTeamList } from './team-list.js';
import { showTeamCreate } from './team-create.js';

let pickerCount = 0;

// Pick a team (Plan 4 spec 4.3, mockup 08): a card with the team list (src/ui/team-list.js, shared
// with step 3 of the first run: every team as a row, a search box over both names once there are
// more than teams.listSearchFrom teams, Join or Full) and Back. Join resolves { team } once the
// server put the player in it ({ team: null } when the server says the player is in a team
// already: the caller asks `me` again), or null for Back or Escape. Create a team (team invites
// spec) opens the create card (src/ui/team-create.js) in place of the list; a team made there
// resolves the picker as a join does, Back returns to the list. maxMembers: the settings' cap
// from `me`. teams: config.teams.
export function showTeamPicker(root, { api, teams, maxMembers, doc = document }) {
  return new Promise((resolve) => {
    pickerCount += 1;
    const id = `pick-${pickerCount}`;
    const backdrop = doc.createElement('div');
    backdrop.className = 'card-backdrop';
    backdrop.innerHTML = `
      <div class="card picker" role="dialog" aria-modal="true" aria-labelledby="${id}-title">
        <h2 class="card__title" id="${id}-title"></h2>
        <p class="picker__intro"></p>
      </div>`;
    backdrop.querySelector('.card__title').textContent = PICK_COPY.title;
    backdrop.querySelector('.picker__intro').textContent = PICK_COPY.intro;

    let creating = false;
    const list = createTeamList({
      api,
      teams,
      maxMembers,
      onJoined: (result) => finish(result),
      onCreate: () => openCreate(),
      doc,
    });
    backdrop.querySelector('.card').append(list.element);
    const back = doc.createElement('button');
    back.type = 'button';
    back.className = 'card__button card__button--secondary';
    back.dataset.action = 'back';
    back.textContent = PICK_COPY.back;
    list.foot.prepend(back);

    // The create card takes the picker's place; the list comes back after its Back.
    async function openCreate() {
      if (creating) return;
      creating = true;
      backdrop.style.display = 'none';
      const made = await showTeamCreate(root, { api, teams, doc });
      creating = false;
      if (made) return finish(made);
      backdrop.style.display = '';
      list.create.focus();
    }

    function finish(result) {
      doc.removeEventListener('keydown', onKeydown);
      backdrop.remove();
      resolve(result);
    }

    function onKeydown(event) {
      if (event.code !== 'Escape' || creating) return;
      event.stopPropagation();
      finish(null);
    }

    back.addEventListener('click', () => finish(null), { once: true });
    doc.addEventListener('keydown', onKeydown);
    root.append(backdrop);
    back.focus();
    list.load();
  });
}
