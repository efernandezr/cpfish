import { PICK_COPY, pickMembers, pickFinished, pickCount, joinLabel } from './copy.js';
import { teamTile } from './team-icons.js';
import { showTeamCreate } from './team-create.js';
import { teamDisplayName, teamSubName, teamNameKey } from '../../shared/team-rules.js';

let pickerCount = 0;

// Pick a team (Plan 4 spec 4.3, mockup 08): a card with every team as a row (the tile, the
// nickname large and the functional name small, or "No nickname yet", members of the cap,
// finishers, Join or Full), a search box over both names once there are more than
// teams.listSearchFrom teams, and Back. Join calls api.join and resolves { team } once the server
// put the player in it ({ team: null } when the server says the player is in a team already: the
// caller asks `me` again), or null for Back or Escape. A team that filled up meanwhile reloads the
// list with a line saying so. Create a team (team invites spec) opens the create card
// (src/ui/team-create.js) in place of the list; a team made there resolves the picker as a join
// does, Back returns to the list. maxMembers: the settings' cap from `me`. teams: config.teams.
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
        <label class="picker__search" hidden><span class="visually-hidden"></span><input type="search" /></label>
        <div class="picker__head" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span></div>
        <div class="picker__list" role="list"></div>
        <p class="picker__status" role="status"></p>
        <div class="picker__foot">
          <button type="button" class="card__button card__button--secondary" data-action="back"></button>
          <button type="button" class="card__button" data-action="create"></button>
          <span class="picker__count"></span>
        </div>
      </div>`;
    backdrop.querySelector('.card__title').textContent = PICK_COPY.title;
    backdrop.querySelector('.picker__intro').textContent = PICK_COPY.intro;
    const searchBox = backdrop.querySelector('.picker__search');
    searchBox.querySelector('span').textContent = PICK_COPY.searchLabel;
    const search = searchBox.querySelector('input');
    search.placeholder = PICK_COPY.searchPlaceholder;
    const [, team, members, finished] = backdrop.querySelectorAll('.picker__head span');
    team.textContent = PICK_COPY.team;
    members.textContent = PICK_COPY.members;
    finished.textContent = PICK_COPY.finished;
    const list = backdrop.querySelector('.picker__list');
    const status = backdrop.querySelector('.picker__status');
    const count = backdrop.querySelector('.picker__count');
    const back = backdrop.querySelector('[data-action="back"]');
    back.textContent = PICK_COPY.back;
    const create = backdrop.querySelector('[data-action="create"]');
    create.textContent = PICK_COPY.create;

    let rows = [];
    let joining = false;
    let creating = false;

    function message(text, withRetry = false) {
      status.textContent = text;
      if (withRetry) {
        const retry = doc.createElement('button');
        retry.type = 'button';
        retry.className = 'card__button card__button--secondary';
        retry.dataset.action = 'retry';
        retry.textContent = PICK_COPY.retry;
        retry.addEventListener('click', () => load());
        status.append(' ', retry);
      }
    }

    function row(entry) {
      const item = doc.createElement('div');
      item.className = 'picker__row';
      item.setAttribute('role', 'listitem');
      item.dataset.team = entry.id;
      const names = doc.createElement('span');
      names.className = 'picker__names';
      const big = doc.createElement('span');
      big.className = 'picker__nickname';
      big.textContent = teamDisplayName(entry);
      const small = doc.createElement('span');
      small.className = 'picker__name';
      small.textContent = teamSubName(entry) || PICK_COPY.noNickname;
      names.append(big, small);
      const memberCount = doc.createElement('span');
      memberCount.className = 'picker__num';
      memberCount.textContent = pickMembers(entry.members, maxMembers);
      const finishers = doc.createElement('span');
      finishers.className = 'picker__num picker__muted';
      finishers.textContent = pickFinished(entry.finishers);
      const join = doc.createElement('button');
      join.type = 'button';
      join.className = 'card__button picker__join';
      join.textContent = entry.full ? PICK_COPY.full : PICK_COPY.join;
      join.disabled = entry.full;
      join.setAttribute('aria-label', entry.full ? `${teamDisplayName(entry)}: ${PICK_COPY.full}` : joinLabel(teamDisplayName(entry)));
      join.addEventListener('click', () => choose(entry));
      item.append(teamTile(entry, 44, { tileInk: teams.tileInk, doc }), names, memberCount, finishers, join);
      return item;
    }

    function render() {
      const query = teamNameKey(search.value);
      const shown = query ? rows.filter((entry) => `${teamNameKey(entry.nickname ?? '')} ${teamNameKey(entry.name)}`.includes(query)) : rows;
      list.replaceChildren(...shown.map(row));
      count.textContent = pickCount(rows.length);
      if (rows.length === 0) message(PICK_COPY.empty);
      else if (shown.length === 0) message(PICK_COPY.noMatch);
    }

    async function load(note = '') {
      message(PICK_COPY.loading);
      const answer = await api.teams();
      if (!backdrop.isConnected) return;
      if (answer.status !== 200 || !Array.isArray(answer.body?.rows)) {
        list.replaceChildren();
        return message(PICK_COPY.offline, true);
      }
      rows = answer.body.rows;
      searchBox.hidden = rows.length <= teams.listSearchFrom;
      status.textContent = note;
      render();
    }

    async function choose(entry) {
      if (joining) return;
      joining = true;
      const answer = await api.join(entry.id);
      joining = false;
      if (!backdrop.isConnected) return;
      if (answer.status === 200 && answer.body?.team) return finish({ team: answer.body.team });
      if (answer.body?.error === 'in-team') return finish({ team: null });
      if (answer.body?.error === 'full' || answer.body?.error === 'team') return load(PICK_COPY.filled);
      return message(PICK_COPY.offline, true);
    }

    // The create card takes the picker's place; the list comes back after its Back.
    async function openCreate() {
      if (creating || joining) return;
      creating = true;
      backdrop.style.display = 'none';
      const made = await showTeamCreate(root, { api, teams, doc });
      creating = false;
      if (made) return finish(made);
      backdrop.style.display = '';
      create.focus();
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

    search.addEventListener('input', () => {
      status.textContent = '';
      render();
    });
    back.addEventListener('click', () => finish(null), { once: true });
    create.addEventListener('click', () => openCreate());
    doc.addEventListener('keydown', onKeydown);
    root.append(backdrop);
    back.focus();
    load();
  });
}
