import { PICK_COPY, pickMembers, pickFinished, pickCount, joinLabel, fullLabel } from './copy.js';
import { teamTile } from './team-icons.js';
import { orderTeams } from '../game/first-run.js';
import { teamDisplayName, teamSubName, teamNameKey } from '../../shared/team-rules.js';

// The team list (Plan 4 spec 4.3, onboarding spec 4.3), shared by the Pick a team card
// (src/ui/team-picker.js) and step 3 of the first run (src/ui/first-run-team.js): every team as a
// row (the tile, the nickname large and the functional name small, or "No nickname yet", members
// of the cap, finishers, Join or Full), a search box over both names once there are more than
// teams.listSearchFrom teams, a status line with Try again, and a foot with the Create button.
// Join calls api.join and calls onJoined({ team }) once the server put the player in the team
// ({ team: null } when the server says the player is in one already: the caller asks `me` again).
// A team that filled up meanwhile reloads the list with a line saying so. The Create button calls
// onCreate().
// finished: false drops the Finished column. order: 'name' keeps the server's order; 'room-first'
// puts teams with room first, the fullest first (orderTeams). membersText(members, max) words the
// members cell. note: a line under the list on the first load. foot is the row a wrapper adds its
// own buttons to (the card's Back). teams: config.teams; maxMembers: the settings' cap from `me`.
export function createTeamList({
  api,
  teams,
  maxMembers,
  finished = true,
  order = 'name',
  membersText = pickMembers,
  searchPlaceholder = PICK_COPY.searchPlaceholder,
  createPrompt = '',
  createLabel = PICK_COPY.create,
  showCount = true,
  note = '',
  onJoined,
  onCreate,
  doc = document,
}) {
  const element = doc.createElement('div');
  element.className = 'team-list';
  if (!finished) element.classList.add('team-list--no-finished');
  element.innerHTML = `
    <label class="picker__search" hidden><span class="visually-hidden"></span><input type="search" /></label>
    <div class="picker__head" aria-hidden="true"><span></span><span></span><span></span>${finished ? '<span></span>' : ''}<span></span></div>
    <div class="picker__list" role="list"></div>
    <p class="picker__status" role="status"></p>
    <div class="picker__foot">
      <span class="picker__prompt"></span>
      <button type="button" class="card__button" data-action="create"></button>
      <span class="picker__count"></span>
    </div>`;
  const searchBox = element.querySelector('.picker__search');
  searchBox.querySelector('span').textContent = PICK_COPY.searchLabel;
  const search = searchBox.querySelector('input');
  search.placeholder = searchPlaceholder;
  const heads = element.querySelectorAll('.picker__head span');
  heads[1].textContent = PICK_COPY.team;
  heads[2].textContent = PICK_COPY.members;
  if (finished) heads[3].textContent = PICK_COPY.finished;
  const list = element.querySelector('.picker__list');
  const status = element.querySelector('.picker__status');
  const foot = element.querySelector('.picker__foot');
  const count = element.querySelector('.picker__count');
  const prompt = element.querySelector('.picker__prompt');
  prompt.textContent = createPrompt;
  prompt.hidden = !createPrompt;
  count.hidden = !showCount;
  const create = element.querySelector('[data-action="create"]');
  create.textContent = createLabel;

  let rows = [];
  let joining = false;
  let firstNote = note;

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
    memberCount.textContent = membersText(entry.members, maxMembers);
    const join = doc.createElement('button');
    join.type = 'button';
    join.className = 'card__button picker__join';
    join.textContent = entry.full ? PICK_COPY.full : PICK_COPY.join;
    join.disabled = entry.full;
    join.setAttribute('aria-label', entry.full ? fullLabel(teamDisplayName(entry)) : joinLabel(teamDisplayName(entry)));
    join.addEventListener('click', () => choose(entry));
    item.append(teamTile(entry, 44, { tileInk: teams.tileInk, doc }), names, memberCount);
    if (finished) {
      const finishers = doc.createElement('span');
      finishers.className = 'picker__num picker__muted';
      finishers.textContent = pickFinished(entry.finishers);
      item.append(finishers);
    }
    item.append(join);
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

  async function load(line = '') {
    message(PICK_COPY.loading);
    const answer = await api.teams();
    if (!element.isConnected) return;
    if (answer.status !== 200 || !Array.isArray(answer.body?.rows)) {
      list.replaceChildren();
      return message(PICK_COPY.offline, true);
    }
    rows = order === 'room-first' ? orderTeams(answer.body.rows) : answer.body.rows;
    searchBox.hidden = rows.length <= teams.listSearchFrom;
    status.textContent = line || firstNote;
    firstNote = '';
    render();
  }

  async function choose(entry) {
    if (joining) return;
    joining = true;
    const answer = await api.join(entry.id);
    joining = false;
    if (!element.isConnected) return;
    if (answer.status === 200 && answer.body?.team) return onJoined({ team: answer.body.team });
    if (answer.body?.error === 'in-team') return onJoined({ team: null });
    if (answer.body?.error === 'full' || answer.body?.error === 'team') return load(PICK_COPY.filled);
    return message(PICK_COPY.offline, true);
  }

  search.addEventListener('input', () => {
    status.textContent = '';
    render();
  });
  create.addEventListener('click', () => {
    if (!joining) onCreate();
  });

  return {
    element,
    foot,
    create,
    load,
    // The search box when it is shown, else the first Join that works, else Create.
    focus() {
      if (!searchBox.hidden) search.focus();
      else (list.querySelector('.picker__join:not(:disabled)') ?? create).focus();
    },
  };
}
