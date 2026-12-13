import { PICK_COPY, pickPageLine, pickMembers, pickFinished, pickCount, joinLabel, fullLabel } from './copy.js';
import { teamTile } from './team-icons.js';
import { orderTeams } from '../game/first-run.js';
import { pageOf } from '../game/team-pages.js';
import { teamDisplayName, teamSubName, teamNameKey } from '../../shared/team-rules.js';

// The team list (Plan 4 spec 4.3, onboarding spec 4.3), shared by the Pick a team card
// (src/ui/team-picker.js) and step 3 of the first run (src/ui/first-run-team.js): every team as a
// row (the tile, the nickname large and the functional name small, or "No nickname yet", members
// of the cap, finishers, Join or Full), a search box over both names once there are more than
// teams.listSearchFrom teams, pages of teams.pageSize rows with Previous, a page line and Next
// (src/game/team-pages.js; a search goes back to page 1, a reload keeps the page, clamped), a
// status line with Try again, and a foot with the Create button.
// Join calls api.join and calls onJoined({ team }) once the server put the player in the team
// ({ team: null } when the server says the player is in one already: the caller asks `me` again).
// A team that filled up meanwhile reloads the list with a line saying so. The Create button calls
// onCreate().
// finished: false drops the Finished column. order: 'name' keeps the server's order; 'room-first'
// puts teams with room first, the fullest first (orderTeams). membersText(members, max) words the
// members cell. note: a line under the list on the first load. foot is the row a wrapper adds its
// own buttons to (the card's Back). teams: config.teams; maxMembers: the settings' cap from `me`.
// relabel(words) redraws every word in the language in force from the rows it has, the search kept
// and no new request; words: the wrapper's searchPlaceholder, createPrompt and createLabel, read
// again (a language change, Task 11b). Without them the list's own defaults apply.
export function createTeamList({
  api,
  teams,
  maxMembers,
  finished = true,
  order = 'name',
  membersText = pickMembers,
  searchPlaceholder = null,
  createPrompt = '',
  createLabel = null,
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
    <div class="picker__listwrap">
      <div class="picker__list" role="list"></div>
      <p class="picker__empty" aria-hidden="true" hidden></p>
    </div>
    <div class="picker__pager" hidden>
      <button type="button" class="card__button card__button--secondary" data-action="previous"></button>
      <span class="picker__page" role="status" aria-live="polite"></span>
      <button type="button" class="card__button card__button--secondary" data-action="next"></button>
    </div>
    <p class="picker__status" role="status"></p>
    <div class="picker__foot">
      <span class="picker__prompt"></span>
      <button type="button" class="card__button" data-action="create"></button>
      <span class="picker__count"></span>
    </div>`;
  const searchBox = element.querySelector('.picker__search');
  const search = searchBox.querySelector('input');
  const heads = element.querySelectorAll('.picker__head span');
  const list = element.querySelector('.picker__list');
  list.style.setProperty('--page-rows', String(teams.pageSize));
  const empty = element.querySelector('.picker__empty');
  const status = element.querySelector('.picker__status');
  const foot = element.querySelector('.picker__foot');
  const pager = element.querySelector('.picker__pager');
  const previous = pager.querySelector('[data-action="previous"]');
  const next = pager.querySelector('[data-action="next"]');
  const pageLine = pager.querySelector('.picker__page');
  const count = element.querySelector('.picker__count');
  const prompt = element.querySelector('.picker__prompt');
  count.hidden = !showCount;
  const create = element.querySelector('[data-action="create"]');

  let rows = [];
  let loaded = false;
  let joining = false;
  let page = 1;
  let firstNote = note;
  // What the status line says, as a function that words it, so relabel can say it again.
  let statusWords = null;
  let statusRetry = false;
  let words = { searchPlaceholder, createPrompt, createLabel };

  function message(read, withRetry = false) {
    statusWords = read;
    statusRetry = withRetry;
    status.textContent = read();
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

  const noMatchWords = () => PICK_COPY.noMatch;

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
    // Both names keep one line with an ellipsis (styles.css); the title gives the whole name.
    big.title = big.textContent;
    const small = doc.createElement('span');
    small.className = 'picker__name';
    small.textContent = teamSubName(entry) || PICK_COPY.noNickname;
    small.title = small.textContent;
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
    empty.hidden = true;
    status.classList.remove('visually-hidden');
    const cut = pageOf(shown, page, teams.pageSize);
    page = cut.page;
    list.replaceChildren(...cut.rows.map(row));
    // The pager and the full page height belong to a full list of more than one page; a search that
    // leaves one page keeps their room (the pager's contents go invisible) so the card holds still.
    const paged = rows.length > teams.pageSize;
    pager.hidden = !paged;
    pager.classList.toggle('is-idle', paged && cut.pages <= 1);
    list.classList.toggle('is-paged', paged);
    previous.disabled = cut.page <= 1;
    next.disabled = cut.page >= cut.pages;
    pageLine.textContent = pickPageLine(cut.page, cut.pages);
    count.textContent = pickCount(rows.length);
    if (rows.length === 0) message(() => PICK_COPY.empty);
    else if (shown.length === 0) {
      // A paged list holds its page height, so the line is drawn over the reserved space (aria-hidden)
      // and spoken from the status line, visually hidden; a note already in the status wins there.
      if (!statusWords || statusWords === noMatchWords) message(noMatchWords);
      if (paged && statusWords === noMatchWords) {
        status.classList.add('visually-hidden');
      }
      empty.hidden = !paged;
      if (paged) empty.textContent = PICK_COPY.noMatch;
    }
  }

  function clearStatus() {
    statusWords = null;
    status.textContent = '';
  }

  // filled: the line that a team filled up meanwhile (a reload after a refused Join).
  async function load({ filled = false } = {}) {
    message(() => PICK_COPY.loading);
    const answer = await api.teams();
    if (!element.isConnected) return;
    if (answer.status !== 200 || !Array.isArray(answer.body?.rows)) {
      // A failed (re)load keeps no page: the pager hides, empty of its old line and buttons off.
      list.replaceChildren();
      list.classList.remove('is-paged');
      empty.hidden = true;
      pager.hidden = true;
      pageLine.textContent = '';
      previous.disabled = true;
      next.disabled = true;
      loaded = false;
      return message(() => PICK_COPY.offline, true);
    }
    rows = order === 'room-first' ? orderTeams(answer.body.rows) : answer.body.rows;
    loaded = true;
    searchBox.hidden = rows.length <= teams.listSearchFrom;
    const noteNow = firstNote;
    if (filled) message(() => PICK_COPY.filled);
    else if (noteNow) message(() => noteNow);
    else clearStatus();
    firstNote = '';
    render();
  }

  function relabel(update = {}) {
    words = { ...words, ...update };
    searchBox.querySelector('span').textContent = PICK_COPY.searchLabel;
    search.placeholder = words.searchPlaceholder ?? PICK_COPY.searchPlaceholder;
    heads[1].textContent = PICK_COPY.team;
    heads[2].textContent = PICK_COPY.members;
    if (finished) heads[3].textContent = PICK_COPY.finished;
    prompt.textContent = words.createPrompt;
    prompt.hidden = !words.createPrompt;
    create.textContent = words.createLabel ?? PICK_COPY.create;
    previous.textContent = PICK_COPY.previous;
    previous.setAttribute('aria-label', PICK_COPY.previousLabel);
    next.textContent = PICK_COPY.next;
    next.setAttribute('aria-label', PICK_COPY.nextLabel);
    const keep = statusWords;
    const retry = statusRetry;
    if (loaded) render();
    if (keep) message(keep, retry);
  }
  relabel();

  async function choose(entry) {
    if (joining) return;
    joining = true;
    const answer = await api.join(entry.id);
    joining = false;
    if (!element.isConnected) return;
    if (answer.status === 200 && answer.body?.team) return onJoined({ team: answer.body.team });
    if (answer.body?.error === 'in-team') return onJoined({ team: null });
    if (answer.body?.error === 'full' || answer.body?.error === 'team') return load({ filled: true });
    return message(() => PICK_COPY.offline, true);
  }

  previous.addEventListener('click', () => {
    page -= 1;
    render();
  });
  next.addEventListener('click', () => {
    page += 1;
    render();
  });
  search.addEventListener('input', () => {
    page = 1;
    clearStatus();
    render();
  });
  create.addEventListener('click', () => {
    if (!joining) onCreate();
  });

  return {
    element,
    foot,
    create,
    load: () => load(),
    relabel,
    // The search box when it is shown, else the first Join that works, else Create.
    focus() {
      if (!searchBox.hidden) search.focus();
      else (list.querySelector('.picker__join:not(:disabled)') ?? create).focus();
    },
  };
}
