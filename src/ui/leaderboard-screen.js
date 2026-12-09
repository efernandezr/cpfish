import { LEADERBOARD_COPY, formatScore, leaderboardYou, finishedOf, needsMore, teamsFootnote } from './copy.js';
import { teamTile } from './team-icons.js';
import { teamDisplayName, teamSubName } from '../../shared/team-rules.js';

let boardCount = 0;
const VIEWS = ['players', 'teams'];

// The Leaderboard screen (main design 4.1, Plan 3 note sections 4 and 7, Plan 4 spec 4.9, mockups
// 11 and 12): a card with two tabs, Players and Teams, over the title or the End card. load(view)
// asks the server (the leaderboard call of src/net/api.js) and resolves { status, body }; while it
// waits the panel says so, and a board that does not come (no answer, a status other than 200, a
// body without rows) shows the offline line with Try again. Players: rank, name, the team's tile
// and nickname, best score; the asking player's row marked (the session's "you"), and their own
// rank under the list when it is lower. Teams: rank (empty while unranked), the tile with the
// nickname and the functional name small, finishers of members, the average or "needs N more",
// the player's team marked (teamId), and the footnote on how a team is ranked. Left and Right move
// between the tabs; Back or Escape closes it, and the promise resolves. teams: config.teams.
export function showLeaderboardScreen(root, { load, teams, teamId = null, view: startView = 'players', doc = document }) {
  return new Promise((resolve) => {
    boardCount += 1;
    const id = `board-${boardCount}`;
    const backdrop = doc.createElement('div');
    backdrop.className = 'card-backdrop';
    backdrop.innerHTML = `
      <div class="card board" role="dialog" aria-modal="true" aria-labelledby="${id}-title">
        <h2 class="card__title" id="${id}-title"></h2>
        <div class="board__tabs" role="tablist"></div>
        <div class="board__panel" role="tabpanel" id="${id}-panel"></div>
        <p class="board__footnote" hidden></p>
        <div class="card__actions">
          <button type="button" class="card__button" data-action="back"></button>
        </div>
      </div>`;
    backdrop.querySelector('.card__title').textContent = LEADERBOARD_COPY.title;
    const tablist = backdrop.querySelector('.board__tabs');
    tablist.setAttribute('aria-label', LEADERBOARD_COPY.tabsLabel);
    const panel = backdrop.querySelector('.board__panel');
    const footnote = backdrop.querySelector('.board__footnote');
    footnote.textContent = teamsFootnote(teams.minFinishers);
    const tabs = VIEWS.map((view) => {
      const tab = doc.createElement('button');
      tab.type = 'button';
      tab.className = 'board__tab';
      tab.id = `${id}-tab-${view}`;
      tab.dataset.view = view;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', panel.id);
      tab.textContent = LEADERBOARD_COPY[view];
      tab.addEventListener('click', () => show(view));
      tablist.append(tab);
      return tab;
    });
    const back = backdrop.querySelector('[data-action="back"]');
    back.textContent = LEADERBOARD_COPY.back;

    let current = null;
    let request = 0;

    function message(text, withRetry = false) {
      panel.replaceChildren();
      const line = doc.createElement('p');
      line.className = 'board__message';
      line.setAttribute('role', 'status');
      line.textContent = text;
      panel.append(line);
      if (withRetry) {
        const retry = doc.createElement('button');
        retry.type = 'button';
        retry.className = 'card__button card__button--secondary';
        retry.dataset.action = 'retry';
        retry.textContent = LEADERBOARD_COPY.retry;
        retry.addEventListener('click', () => show(current, true));
        panel.append(retry);
      }
    }

    // A team cell: the tile and the name shown large, with the functional name under it when wide.
    function teamCell(team, size, withSub) {
      const cell = doc.createElement('span');
      cell.className = 'board__team';
      if (!team) return cell;
      const names = doc.createElement('span');
      names.className = 'board__names';
      const big = doc.createElement('span');
      big.className = 'board__nickname';
      big.textContent = teamDisplayName(team);
      names.append(big);
      if (withSub) {
        const small = doc.createElement('span');
        small.className = 'board__sub';
        small.textContent = teamSubName(team);
        names.append(small);
      }
      cell.append(teamTile(team, size, { tileInk: teams.tileInk, doc }), names);
      return cell;
    }

    // cells: text or DOM nodes.
    function table(headings, rows, numeric) {
      const element = doc.createElement('table');
      element.className = 'board__table';
      const head = element.createTHead().insertRow();
      headings.forEach((text, index) => {
        const cell = doc.createElement('th');
        cell.scope = 'col';
        cell.textContent = text;
        if (numeric.includes(index)) cell.className = 'board__num';
        head.append(cell);
      });
      const body = element.createTBody();
      for (const { cells, you, muted } of rows) {
        const row = body.insertRow();
        if (you) {
          row.className = 'is-you';
          row.setAttribute('aria-current', 'true');
        }
        cells.forEach((value, index) => {
          const cell = row.insertCell();
          if (value instanceof doc.defaultView.Node) cell.append(value);
          else cell.textContent = String(value);
          if (numeric.includes(index)) cell.className = 'board__num';
          if (muted?.includes(index)) cell.classList.add('board__muted');
        });
      }
      return element;
    }

    function players({ rows, you }) {
      if (rows.length === 0) return message(LEADERBOARD_COPY.empty);
      const headings = [LEADERBOARD_COPY.rank, LEADERBOARD_COPY.name, LEADERBOARD_COPY.team, LEADERBOARD_COPY.bestScore];
      const list = rows.map((row) => ({ cells: [row.rank, row.name, teamCell(row.team, 22, false), formatScore(row.bestScore)], you: you?.rank === row.rank }));
      panel.replaceChildren(table(headings, list, [0, 3]));
      if (you && you.rank > rows.length) {
        const own = doc.createElement('p');
        own.className = 'board__you';
        own.textContent = leaderboardYou(you.rank, you.bestScore);
        panel.append(own);
      }
    }

    function teamsBoard({ rows }) {
      if (rows.length === 0) return message(LEADERBOARD_COPY.noTeams);
      const headings = [LEADERBOARD_COPY.rank, LEADERBOARD_COPY.team, LEADERBOARD_COPY.finishers, LEADERBOARD_COPY.average];
      const list = rows.map((row) => ({
        cells: [row.rank ?? '', teamCell(row, 32, true), finishedOf(row.finishers, row.members), row.rank === null ? needsMore(row.finishersNeeded) : formatScore(row.average)],
        you: row.id === teamId,
        muted: row.rank === null ? [3] : [],
      }));
      panel.replaceChildren(table(headings, list, [0, 2, 3]));
    }

    async function show(view, again = false) {
      if (view === current && !again) return;
      current = view;
      for (const tab of tabs) {
        const selected = tab.dataset.view === view;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
      }
      panel.setAttribute('aria-labelledby', `${id}-tab-${view}`);
      footnote.hidden = view !== 'teams';
      message(LEADERBOARD_COPY.loading);
      request += 1;
      const mine = request;
      const answer = await load(view);
      // A tab clicked while this board was loading wins; this answer is stale.
      if (mine !== request || !backdrop.isConnected) return;
      if (answer?.status !== 200 || !Array.isArray(answer.body?.rows)) return message(LEADERBOARD_COPY.offline, true);
      if (view === 'players') players(answer.body);
      else teamsBoard(answer.body);
    }

    function finish() {
      doc.removeEventListener('keydown', onKeydown);
      backdrop.remove();
      resolve();
    }

    function onKeydown(event) {
      if (event.code === 'Escape') {
        // The tank's own Escape (pause) must not see this one.
        event.stopPropagation();
        finish();
        return;
      }
      if (!tablist.contains(event.target) || (event.code !== 'ArrowLeft' && event.code !== 'ArrowRight')) return;
      event.preventDefault();
      const step = event.code === 'ArrowRight' ? 1 : -1;
      const next = VIEWS[(VIEWS.indexOf(current) + step + VIEWS.length) % VIEWS.length];
      show(next);
      tabs[VIEWS.indexOf(next)].focus();
    }

    back.addEventListener('click', finish, { once: true });
    doc.addEventListener('keydown', onKeydown);
    root.append(backdrop);
    show(startView);
    tabs[VIEWS.indexOf(startView)].focus();
  });
}
