import { TITLE_BOARD_COPY, formatScore, leaderboardYou, liveLine, noRankedTeams } from './copy.js';
import { teamTile } from './team-icons.js';
import { teamDisplayName, teamSubName } from '../../shared/team-rules.js';

// The title's docked leaderboard panel (Plan 4 spec 4.9, mockups 01 to 04): the top teams (tile,
// nickname, functional name, total) and the top players (name, team tile and nickname, best
// score), a live line with the finished dives, a footer with the player's rank or "Log in to see
// your rank.", and Full leaderboard. load(view) is the leaderboard call of src/net/api.js; the
// panel asks for both views on refresh(). States: loading, the boards, empty ("No finished dives
// yet"), offline (with Try again). setAccount({ you, teamId, tag }) sets the footer ('rank',
// 'log-in' or null), the team row to mark, and a tag shown in place of the live line (the closed
// window's "opens 7 December"). onFull runs when Full leaderboard is clicked. shown: config.teams.
// relabel() redraws the words in the language in force from the boards already loaded, with no
// new request (a language change, Task 11b).
export function createTitleBoard({ load, shown, tileInk, onFull = () => {}, doc = document }) {
  const element = doc.createElement('aside');
  element.className = 'title-board';
  element.setAttribute('aria-labelledby', 'title-board-name');
  element.innerHTML = `
    <div class="title-board__head"><h2 id="title-board-name"></h2><span class="title-board__live"></span></div>
    <div class="title-board__body"></div>
    <div class="title-board__foot"><span class="title-board__you"></span><a class="title-board__full" href="#"></a></div>`;
  const live = element.querySelector('.title-board__live');
  const body = element.querySelector('.title-board__body');
  const youLine = element.querySelector('.title-board__you');
  const full = element.querySelector('.title-board__full');
  full.addEventListener('click', (event) => {
    event.preventDefault();
    onFull();
  });

  let account = { you: null, teamId: null, tag: null };
  let boards = null;
  let request = 0;

  function section(title, note, rows) {
    const block = doc.createElement('div');
    block.className = 'title-board__section';
    const heading = doc.createElement('div');
    heading.className = 'title-board__label';
    heading.innerHTML = '<span></span><span class="title-board__rule"></span><span class="title-board__note"></span>';
    heading.firstElementChild.textContent = title;
    heading.lastElementChild.textContent = note;
    block.append(heading, ...rows);
    return block;
  }

  function line(rank, parts, score, mine = false) {
    const row = doc.createElement('div');
    row.className = mine ? 'title-board__row is-you' : 'title-board__row';
    const place = doc.createElement('span');
    place.className = 'title-board__rank';
    place.textContent = String(rank);
    const value = doc.createElement('span');
    value.className = 'title-board__score';
    value.textContent = formatScore(score);
    row.append(place, ...parts, value);
    return row;
  }

  function names(big, small) {
    const holder = doc.createElement('span');
    holder.className = 'title-board__names';
    holder.append(big);
    const under = doc.createElement('span');
    under.className = 'title-board__sub';
    if (typeof small === 'string') under.textContent = small;
    else if (small) under.append(...small);
    holder.append(under);
    return holder;
  }

  function teamRows(rows) {
    const ranked = rows.filter((row) => row.rank !== null).slice(0, shown.teams);
    if (ranked.length === 0) {
      const none = doc.createElement('p');
      none.className = 'title-board__message';
      none.textContent = noRankedTeams;
      return [none];
    }
    return ranked.map((row) =>
      line(row.rank, [teamTile(row, 26, { tileInk, doc }), names(teamDisplayName(row), teamSubName(row))], row.total, row.id === account.teamId),
    );
  }

  function playerRows(rows) {
    return rows.slice(0, shown.players).map((row) => {
      const team = row.team ? [teamTile(row.team, 16, { tileInk, doc }), teamDisplayName(row.team)] : null;
      return line(row.rank, [names(row.name, team)], row.bestScore);
    });
  }

  function message(text, withRetry = false) {
    const note = doc.createElement('p');
    note.className = 'title-board__message';
    note.setAttribute('role', 'status');
    note.textContent = text;
    body.replaceChildren(note);
    if (withRetry) {
      const retry = doc.createElement('button');
      retry.type = 'button';
      retry.className = 'card__button card__button--secondary title-board__retry';
      retry.dataset.action = 'retry';
      retry.textContent = TITLE_BOARD_COPY.retry;
      retry.addEventListener('click', () => refresh());
      body.append(retry);
    }
  }

  function render() {
    youLine.textContent = '';
    youLine.classList.remove('is-mine');
    if (!boards) return;
    if (boards === 'offline') {
      live.textContent = account.tag ?? TITLE_BOARD_COPY.offlineTag;
      return message(TITLE_BOARD_COPY.offline, true);
    }
    const { teams, players } = boards;
    live.textContent = account.tag ?? liveLine(players.finishedDives ?? 0);
    if (players.rows.length === 0) message(TITLE_BOARD_COPY.empty);
    else body.replaceChildren(section(TITLE_BOARD_COPY.teams, TITLE_BOARD_COPY.teamsNote, teamRows(teams.rows)), section(TITLE_BOARD_COPY.players, TITLE_BOARD_COPY.playersNote, playerRows(players.rows)));
    if (account.you === 'log-in') youLine.textContent = TITLE_BOARD_COPY.logIn;
    if (account.you === 'rank' && players.rows.length > 0) {
      youLine.textContent = players.you ? leaderboardYou(players.you.rank, players.you.bestScore) : TITLE_BOARD_COPY.noRank;
      youLine.classList.add('is-mine');
    }
  }

  async function refresh() {
    request += 1;
    const mine = request;
    boards = null;
    live.textContent = '';
    message(TITLE_BOARD_COPY.loading);
    const [teams, players] = await Promise.all([load('teams'), load('players')]);
    if (mine !== request) return;
    const fine = (answer) => answer?.status === 200 && Array.isArray(answer.body?.rows);
    boards = fine(teams) && fine(players) ? { teams: teams.body, players: players.body } : 'offline';
    render();
  }

  function relabel() {
    element.querySelector('h2').textContent = TITLE_BOARD_COPY.title;
    full.textContent = TITLE_BOARD_COPY.full;
    if (boards) render();
    else if (request > 0) message(TITLE_BOARD_COPY.loading);
  }
  relabel();

  return {
    element,
    refresh,
    relabel,
    setAccount(next) {
      account = { ...account, ...next };
      render();
    },
  };
}
