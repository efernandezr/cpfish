import {
  ADMIN_COPY,
  TITLE_COPY,
  formatScore,
  newsDate,
  newsMeta,
  charCount,
  teamsCount,
  playersCount,
  whoLine,
  reportError,
  opensOnLine,
  closedOnLine,
  TEAM_ICON_NAMES,
  quizBalloonTitle,
  QUIZ_BALLOON_CORNERS,
  questionsNote,
  questionsCount,
  questionMeta,
  balloonFull,
} from '../ui/copy.js';
import { teamTile, teamIconSvg } from '../ui/team-icons.js';
import { createEmailField } from '../ui/email-field.js';
import { showAccountScreen } from '../ui/account-screen.js';
import { TEAM_ICON_IDS } from '../../shared/team-icons.js';
import { inviteLink } from '../../shared/invite-code.js';
import { teamDisplayName, teamNameKey } from '../../shared/team-rules.js';
import { windowState } from '../../shared/game-window.js';

const TABS = ['teams', 'players', 'news', 'questions', 'settings', 'report'];

// The admin page, admin.html (Plan 4 spec 4.6, mockups 15 to 18): a header with the game logo and
// pill tabs (Teams, Players, News, Questions, Settings, Report), and on the first four a list on
// the left and a form panel on the right. Only an admin session gets in: without one the Log in card
// opens, and a player who is not an admin gets a line saying so. api: src/net/api.js; config:
// the shared config; fetchFn: for the CSV download (the report is not JSON); now: the clock.
export async function mountAdminPage(root, { api, config, fetchFn = (...args) => globalThis.fetch(...args), now = () => new Date(), doc = document, origin = doc.defaultView?.location?.origin ?? window.location.origin }) {
  doc.title = ADMIN_COPY.pageTitle;
  root.className = 'page-shell';
  const tileInk = config.teams.tileInk;
  let tab = 'teams';
  let me = null;

  const el = (tag, className, text) => {
    const node = doc.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const button = (label, className, onClick) => {
    const node = el('button', className, label);
    node.type = 'button';
    node.addEventListener('click', onClick);
    return node;
  };
  const field = (labelText, input, hint) => {
    const holder = el('div', 'admin-field');
    const label = el('label', 'register__label', labelText);
    if (input.id) label.htmlFor = input.id;
    holder.append(label, input);
    if (hint) holder.append(el('p', 'account__hint', hint));
    return holder;
  };
  const textInput = (id, value = '', type = 'text') => {
    const input = el('input', 'register__field');
    input.id = id;
    input.type = type;
    input.value = value;
    input.spellcheck = false;
    return input;
  };
  // A link-styled action that asks for a second click before it runs.
  const confirmed = (label, className, run) => {
    let armed = false;
    const node = button(label, `page-action ${className}`, async () => {
      if (!armed) {
        armed = true;
        node.textContent = `${label}: ${ADMIN_COPY.confirm}`;
        return;
      }
      node.disabled = true;
      await run();
    });
    return node;
  };
  const table = (headings) => {
    const node = el('table', 'page-table admin-table');
    const row = node.createTHead().insertRow();
    for (const text of headings) {
      const cell = el('th', '', text);
      cell.scope = 'col';
      row.append(cell);
    }
    return { node, body: node.createTBody() };
  };
  const cells = (row, values) => {
    for (const value of values) {
      const cell = row.insertCell();
      if (value instanceof doc.defaultView.Node) cell.append(value);
      else cell.textContent = value ?? '';
    }
    return row;
  };
  const teamCell = (team) => {
    const holder = el('span', 'admin-team');
    if (!team) return holder;
    holder.append(teamTile(team, 20, { tileInk, doc }), teamDisplayName(team));
    return holder;
  };
  const errorLine = () => {
    const line = el('p', 'account__error');
    line.setAttribute('role', 'alert');
    return line;
  };

  function header() {
    const bar = el('header', 'page-header');
    const logo = el('img', 'page-header__logo');
    logo.src = config.brand.gameLogo;
    logo.alt = TITLE_COPY.name;
    bar.append(logo);
    if (me?.player.role === 'admin') {
      const nav = el('nav', 'page-nav');
      nav.setAttribute('aria-label', ADMIN_COPY.tabsLabel);
      for (const id of TABS) {
        const pill = button(ADMIN_COPY.tabs[id], 'board__tab', () => {
          tab = id;
          show();
        });
        pill.dataset.tab = id;
        pill.setAttribute('aria-current', String(id === tab));
        nav.append(pill);
      }
      bar.append(nav);
    }
    if (me) {
      const who = el('span', 'page-header__who', `${whoLine(me.player.name, me.player.role)} · `);
      who.append(
        button(ADMIN_COPY.logOut, 'page-header__out', async () => {
          await api.logout();
          await start();
        }),
      );
      bar.append(who);
    }
    return bar;
  }

  // --- Teams -------------------------------------------------------------------------------------

  async function teamsTab(split) {
    const [answer, people] = await Promise.all([api.adminList('teams'), api.adminList('players')]);
    if (answer.status !== 200 || people.status !== 200) return split.replaceWith(el('p', 'page-note', ADMIN_COPY.offline));
    const rows = answer.body.rows;
    const players = people.body.rows;
    const main = el('main', 'page-panel page-panel--list');
    const head = el('div', 'page-panel__head');
    head.append(el('h1', '', ADMIN_COPY.teamsTitle), el('span', 'page-muted', teamsCount(rows.length, players.length)));
    const search = textInput('admin-team-search', '', 'search');
    search.placeholder = ADMIN_COPY.teamSearch;
    search.setAttribute('aria-label', ADMIN_COPY.teamSearch);
    const { node, body } = table(['', ADMIN_COPY.nickname, ADMIN_COPY.functionalName, ADMIN_COPY.captain, ADMIN_COPY.members, ADMIN_COPY.finished, ADMIN_COPY.total, ADMIN_COPY.inviteLink, '']);
    const side = el('aside', 'page-panel page-panel--side admin-form');

    function list() {
      const query = teamNameKey(search.value);
      body.replaceChildren();
      for (const team of rows.filter((row) => !query || `${teamNameKey(row.nickname ?? '')} ${teamNameKey(row.name)}`.includes(query))) {
        const row = cells(body.insertRow(), [
          teamTile(team, 34, { tileInk, doc }),
          el('strong', '', team.nickname ?? ADMIN_COPY.noNickname),
          el('span', 'page-muted', team.name),
          team.captain ? team.captain.name : el('span', 'page-muted', ADMIN_COPY.noCaptain),
          String(team.members),
          String(team.finishers),
          team.total ? formatScore(team.total) : '',
          team.inviteCode ? el('span', 'page-muted admin-invite', inviteLink(origin, team.inviteCode)) : '',
          el('span', 'page-actions'),
        ]);
        row.dataset.team = team.id;
        if (team.madeByPlayer) row.cells[7].append(' ', el('span', 'page-tag', ADMIN_COPY.playerMade));
        const actions = row.lastChild.firstChild;
        actions.append(button(ADMIN_COPY.edit, 'page-action', () => teamForm(team)), button(ADMIN_COPY.setCaptain, 'page-action', () => captainForm(team)));
        if (team.members === 0) {
          actions.append(
            confirmed(ADMIN_COPY.delete, 'page-action--remove', async () => {
              const done = await api.adminDelete('teams', { id: team.id });
              if (done.status === 204) show();
            }),
          );
        } else {
          const off = el('span', 'page-action page-action--off', ADMIN_COPY.delete);
          off.title = ADMIN_COPY.onlyEmpty;
          actions.append(off);
        }
      }
    }

    // Create (team null) or Edit: both names, the icon grid, the 8 colors; the captain email only
    // at creation (Set captain changes it later).
    function teamForm(team = null) {
      side.replaceChildren(el('h2', '', team ? ADMIN_COPY.editTeam : ADMIN_COPY.createTeam));
      const name = textInput('admin-team-name', team?.name ?? '');
      const nickname = textInput('admin-team-nickname', team?.nickname ?? '');
      let icon = team?.icon ?? null;
      let color = team?.color ?? null;
      const icons = el('div', 'admin-icons');
      icons.setAttribute('role', 'group');
      icons.setAttribute('aria-label', ADMIN_COPY.icon);
      for (const id of TEAM_ICON_IDS) {
        const choice = button('', 'admin-icon', () => {
          icon = id;
          paint();
        });
        choice.dataset.icon = id;
        choice.title = TEAM_ICON_NAMES[id];
        choice.setAttribute('aria-label', TEAM_ICON_NAMES[id]);
        choice.innerHTML = teamIconSvg(id, 24);
        icons.append(choice);
      }
      const colors = el('div', 'admin-colors');
      colors.setAttribute('role', 'group');
      colors.setAttribute('aria-label', ADMIN_COPY.color);
      config.teams.colors.forEach((value, index) => {
        const swatch = button('', 'admin-color', () => {
          color = value;
          paint();
        });
        swatch.dataset.color = value;
        swatch.style.background = value;
        swatch.setAttribute('aria-label', `${ADMIN_COPY.color} ${index + 1}`);
        colors.append(swatch);
      });
      function paint() {
        for (const choice of icons.children) {
          const on = choice.dataset.icon === icon;
          choice.setAttribute('aria-pressed', String(on));
          choice.style.background = on ? color ?? '' : '';
          choice.style.color = on && color ? tileInk : '';
        }
        for (const swatch of colors.children) swatch.setAttribute('aria-pressed', String(swatch.dataset.color === color));
      }
      paint();
      const nicknameLabel = `${ADMIN_COPY.nickname} ${ADMIN_COPY.optional}`;
      side.append(field(ADMIN_COPY.functionalName, name), field(nicknameLabel, nickname, ADMIN_COPY.nicknameHint));
      side.append(el('div', 'register__label', ADMIN_COPY.icon), icons, el('div', 'register__label', ADMIN_COPY.color), colors);
      const captainEmail = createEmailField({ id: 'admin-team-captain', accounts: config.accounts, doc });
      if (!team) side.append(field(`${ADMIN_COPY.captainEmail} ${ADMIN_COPY.optional}`, captainEmail.element, ADMIN_COPY.captainHint));
      side.querySelector('#admin-team-captain')?.closest('.admin-field')?.querySelector('label')?.setAttribute('for', 'admin-team-captain');
      const error = errorLine();
      const actions = el('div', 'card__actions');
      actions.append(
        button(team ? ADMIN_COPY.save : ADMIN_COPY.createTeam, 'card__button', async () => {
          error.textContent = '';
          if (!icon) return (error.textContent = ADMIN_COPY.pickIcon);
          if (!color) return (error.textContent = ADMIN_COPY.pickColor);
          const body = { name: name.value, nickname: nickname.value, icon, color };
          const answer = team
            ? await api.adminUpdate('teams', { id: team.id, ...body })
            : await api.adminCreate('teams', { ...body, ...(captainEmail.email() ? { captainEmail: captainEmail.email() } : {}) });
          if (answer.status === 200 || answer.status === 201) return show();
          const code = answer.body?.error;
          error.textContent =
            { 'name-taken': ADMIN_COPY.nameTaken, 'nickname-taken': ADMIN_COPY.nicknameTaken, captain: ADMIN_COPY.captainUnknown, name: ADMIN_COPY.badName, nickname: ADMIN_COPY.badNickname, icon: ADMIN_COPY.pickIcon, color: ADMIN_COPY.pickColor }[code] ??
            ADMIN_COPY.failed;
        }),
      );
      if (team) actions.append(button(ADMIN_COPY.cancel, 'card__button card__button--secondary', () => teamForm()));
      side.append(error, actions);
    }

    function captainForm(team) {
      side.replaceChildren(el('h2', '', `${ADMIN_COPY.setCaptain}: ${teamDisplayName(team)}`));
      const select = el('select', 'register__field');
      select.id = 'admin-captain';
      select.append(new doc.defaultView.Option(ADMIN_COPY.captainNone, ''));
      for (const player of players.filter((candidate) => candidate.team?.id === team.id)) {
        select.append(new doc.defaultView.Option(player.name, player.id, false, player.id === team.captain?.id));
      }
      const error = errorLine();
      const actions = el('div', 'card__actions');
      actions.append(
        button(ADMIN_COPY.save, 'card__button', async () => {
          const answer = await api.adminUpdate('teams', { id: team.id, captainId: select.value || null });
          if (answer.status === 200) return show();
          error.textContent = ADMIN_COPY.failed;
        }),
        button(ADMIN_COPY.cancel, 'card__button card__button--secondary', () => teamForm()),
      );
      side.append(field(ADMIN_COPY.captainPick, select), error, actions);
    }

    search.addEventListener('input', list);
    main.append(head, search, node);
    list();
    teamForm();
    split.replaceChildren(main, side);
  }

  // --- Players -----------------------------------------------------------------------------------

  async function playersTab(split) {
    const teams = await api.adminList('teams');
    if (teams.status !== 200) return split.replaceWith(el('p', 'page-note', ADMIN_COPY.offline));
    const main = el('main', 'page-panel page-panel--list');
    const head = el('div', 'page-panel__head');
    const count = el('span', 'page-muted');
    head.append(el('h1', '', ADMIN_COPY.playersTitle), count);
    const search = textInput('admin-player-search', '', 'search');
    search.placeholder = ADMIN_COPY.playerSearch;
    search.setAttribute('aria-label', ADMIN_COPY.playerSearch);
    const { node, body } = table([ADMIN_COPY.name, ADMIN_COPY.email, ADMIN_COPY.team, ADMIN_COPY.role, '', ADMIN_COPY.runs, ADMIN_COPY.best, ADMIN_COPY.lastDive]);
    const side = el('aside', 'page-panel page-panel--side admin-form');
    side.append(el('h2', '', ADMIN_COPY.editPlayer), el('p', 'page-muted', ADMIN_COPY.pickPlayer));
    let request = 0;

    async function list() {
      request += 1;
      const mine = request;
      const answer = await api.adminList('players', search.value.trim());
      if (mine !== request) return;
      body.replaceChildren();
      const rows = answer.status === 200 ? answer.body.rows : [];
      count.textContent = playersCount(rows.length);
      for (const player of rows) {
        const role = el('span', player.role === 'admin' ? 'admin-pill is-admin' : 'admin-pill', player.role);
        const row = cells(body.insertRow(), [
          el('strong', '', player.name),
          el('span', 'page-muted', player.email),
          player.team ? teamCell(player.team) : el('span', 'page-muted', ADMIN_COPY.noTeam),
          role,
          player.hidden ? el('span', 'admin-hidden', ADMIN_COPY.hiddenTag) : '',
          String(player.runs),
          player.bestScore === null ? '' : formatScore(player.bestScore),
          player.lastDiveAt ? newsDate(player.lastDiveAt) : '',
        ]);
        row.dataset.player = player.id;
        row.className = 'is-pickable';
        row.addEventListener('click', () => playerForm(player));
      }
    }

    function playerForm(player) {
      side.replaceChildren(el('h2', '', ADMIN_COPY.editPlayer));
      const name = textInput('admin-player-name', player.name);
      const email = createEmailField({ id: 'admin-player-email', value: player.email, accounts: config.accounts, doc });
      const team = el('select', 'register__field');
      team.id = 'admin-player-team';
      team.append(new doc.defaultView.Option(ADMIN_COPY.noTeam, ''));
      for (const row of teams.body.rows) {
        const label = row.nickname ? `${row.nickname} (${row.name})` : row.name;
        team.append(new doc.defaultView.Option(label, row.id, false, row.id === player.team?.id));
      }
      let role = player.role;
      const roles = el('div', 'board__tabs');
      const rolePill = (value, label) => {
        const pill = button(label, 'board__tab', () => {
          role = value;
          paintRoles();
        });
        pill.dataset.role = value;
        return pill;
      };
      roles.append(rolePill('player', ADMIN_COPY.rolePlayer), rolePill('admin', ADMIN_COPY.roleAdmin));
      const paintRoles = () => {
        for (const pill of roles.children) pill.setAttribute('aria-selected', String(pill.dataset.role === role));
      };
      paintRoles();
      const hidden = el('input');
      hidden.type = 'checkbox';
      hidden.id = 'admin-player-hidden';
      hidden.checked = player.hidden;
      const hiddenLabel = el('label', 'admin-check', ADMIN_COPY.hidden);
      hiddenLabel.prepend(hidden);
      const password = textInput('admin-player-password', '', 'password');
      password.placeholder = ADMIN_COPY.newPasswordPlaceholder;
      password.autocomplete = 'new-password';
      const error = errorLine();
      const actions = el('div', 'card__actions');
      actions.append(
        button(ADMIN_COPY.save, 'card__button', async () => {
          error.textContent = '';
          const changes = { id: player.id, name: name.value, email: email.email(), teamId: team.value || null, role, hidden: hidden.checked };
          if (password.value) changes.password = password.value;
          const answer = await api.adminUpdate('players', changes);
          if (answer.status === 200) {
            await list();
            return playerForm(answer.body.player);
          }
          error.textContent = { 'email-taken': ADMIN_COPY.emailTaken, password: ADMIN_COPY.badPassword }[answer.body?.error] ?? ADMIN_COPY.failed;
        }),
        button(ADMIN_COPY.cancel, 'card__button card__button--secondary', () => playerForm(player)),
      );
      const reset = el('div', 'admin-reset');
      reset.append(field(ADMIN_COPY.newPassword, password, ADMIN_COPY.passwordHint));
      side.append(
        field(ADMIN_COPY.displayName, name),
        field(ADMIN_COPY.email, email.element),
        field(ADMIN_COPY.team, team),
        el('div', 'register__label', ADMIN_COPY.role),
        roles,
        hiddenLabel,
        reset,
        error,
        actions,
      );
    }

    search.addEventListener('input', list);
    main.append(head, search, node);
    split.replaceChildren(main, side);
    await list();
  }

  // --- News --------------------------------------------------------------------------------------

  async function newsTab(split) {
    const answer = await api.adminList('news');
    if (answer.status !== 200) return split.replaceWith(el('p', 'page-note', ADMIN_COPY.offline));
    const max = config.news.maxChars;
    const main = el('main', 'page-panel page-panel--list');
    const head = el('div', 'page-panel__head');
    head.append(el('h1', '', ADMIN_COPY.newsTitle), el('span', 'page-muted', ADMIN_COPY.newsNote));
    main.append(head);
    for (const item of answer.body.rows) {
      const row = el('div', 'admin-news');
      row.dataset.news = item.id;
      const text = el('div', 'admin-news__text');
      text.append(el('span', 'page-muted', newsMeta(item.published ? newsDate(item.createdAt) : ADMIN_COPY.draft, [...item.body].length, max)), el('p', '', item.body));
      const controls = el('div', 'admin-news__controls');
      const toggle = button('', 'admin-toggle', async () => {
        const done = await api.adminUpdate('news', { id: item.id, published: !item.published });
        if (done.status === 200) show();
      });
      toggle.setAttribute('role', 'switch');
      toggle.setAttribute('aria-checked', String(item.published));
      toggle.setAttribute('aria-label', ADMIN_COPY.published);
      controls.append(
        el('span', 'page-muted admin-news__state', item.published ? ADMIN_COPY.published : ADMIN_COPY.notPublished),
        toggle,
        confirmed(ADMIN_COPY.delete, 'page-action--remove', async () => {
          const done = await api.adminDelete('news', { id: item.id });
          if (done.status === 204) show();
        }),
      );
      row.append(text, controls);
      main.append(row);
    }
    const side = el('aside', 'page-panel page-panel--side admin-form');
    const body = el('textarea', 'register__field admin-textarea');
    body.id = 'admin-news-text';
    body.maxLength = max;
    const counter = el('p', 'account__hint admin-counter', charCount(0, max));
    body.addEventListener('input', () => {
      counter.textContent = charCount([...body.value].length, max);
    });
    const error = errorLine();
    const send = (published) => async () => {
      error.textContent = '';
      const done = await api.adminCreate('news', { body: body.value, published });
      if (done.status === 201) return show();
      error.textContent = done.body?.error === 'text' ? ADMIN_COPY.badText : ADMIN_COPY.failed;
    };
    const actions = el('div', 'card__actions');
    actions.append(button(ADMIN_COPY.publish, 'card__button', send(true)), button(ADMIN_COPY.saveDraft, 'card__button card__button--secondary', send(false)));
    side.append(el('h2', '', ADMIN_COPY.writeNews), field(ADMIN_COPY.text, body), counter, error, actions);
    split.replaceChildren(main, side);
  }

  // --- Questions (Plan 4d spec 8) ----------------------------------------------------------------

  async function questionsTab(split) {
    const answer = await api.adminList('questions');
    if (answer.status !== 200) return split.replaceWith(el('p', 'page-note', ADMIN_COPY.offline));
    const rows = answer.body.rows;
    const { maxPerBalloon: max, maxQuestionChars, maxOptionChars, balloons } = config.quiz;
    const byBalloon = (id) => rows.filter((row) => row.balloon === id);
    const main = el('main', 'page-panel page-panel--list');
    const head = el('div', 'page-panel__head');
    head.append(el('h1', '', ADMIN_COPY.questionsTitle), el('span', 'page-muted', questionsNote(max)));
    main.append(head);
    const side = el('aside', 'page-panel page-panel--side admin-form');

    // Up and Down swap the pair, then renumber the whole balloon by the order shown, so a gap left
    // by a delete (two questions sharing a position, or a stored position far from its index) never
    // gives two questions the same position. A question already at its new index plus one is left
    // alone.
    const move = async (list, index, to) => {
      const reordered = [...list];
      [reordered[index], reordered[to]] = [reordered[to], reordered[index]];
      const changed = reordered.map((row, i) => ({ row, position: i + 1 })).filter(({ row, position }) => row.position !== position);
      const done = await Promise.all(changed.map(({ row, position }) => api.adminUpdate('questions', { id: row.id, position })));
      if (done.every((reply) => reply.status === 200)) show();
    };

    for (const balloon of balloons) {
      const mine = byBalloon(balloon.id);
      const section = el('section', 'admin-balloon');
      section.dataset.balloon = String(balloon.id);
      const title = el('h2', '', quizBalloonTitle(balloon.id));
      title.append(el('span', 'page-muted admin-balloon__corner', ` · ${QUIZ_BALLOON_CORNERS[balloon.id]} · ${questionsCount(mine.length, max)}`));
      section.append(title);
      mine.forEach((row, index) => {
        const item = el('div', 'admin-question');
        item.dataset.question = String(row.id);
        const text = el('div', 'admin-question__text');
        text.append(el('span', 'page-muted', questionMeta(index + 1, row.published, row.correct)), el('p', '', row.body));
        const controls = el('div', 'admin-question__controls');
        const up = button(ADMIN_COPY.up, 'page-action', () => move(mine, index, index - 1));
        const down = button(ADMIN_COPY.down, 'page-action', () => move(mine, index, index + 1));
        up.disabled = index === 0;
        down.disabled = index === mine.length - 1;
        controls.append(
          button(ADMIN_COPY.edit, 'page-action', () => questionForm(row)),
          up,
          down,
          button(row.published ? ADMIN_COPY.unpublish : ADMIN_COPY.publish, 'page-action', async () => {
            const done = await api.adminUpdate('questions', { id: row.id, published: !row.published });
            if (done.status === 200) show();
          }),
          confirmed(ADMIN_COPY.delete, 'page-action--remove', async () => {
            const done = await api.adminDelete('questions', { id: row.id });
            if (done.status === 204) show();
          }),
        );
        item.append(text, controls);
        section.append(item);
      });
      if (mine.length === 0) section.append(el('p', 'page-muted admin-balloon__empty', ADMIN_COPY.noQuestions));
      main.append(section);
    }

    // Add (question null) or Edit: the balloon (fixed when editing), the text, the four answers with
    // the right one picked, published. A full balloon refuses Add before the server does.
    function questionForm(question = null) {
      side.replaceChildren(el('h2', '', question ? ADMIN_COPY.editQuestion : ADMIN_COPY.addQuestion));
      const balloonSelect = el('select', 'register__field');
      balloonSelect.id = 'admin-question-balloon';
      for (const balloon of balloons) {
        balloonSelect.append(new doc.defaultView.Option(`${quizBalloonTitle(balloon.id)} (${QUIZ_BALLOON_CORNERS[balloon.id]})`, String(balloon.id), false, balloon.id === (question?.balloon ?? balloons[0].id)));
      }
      balloonSelect.disabled = question !== null;
      const body = el('textarea', 'register__field admin-textarea');
      body.id = 'admin-question-text';
      body.maxLength = maxQuestionChars;
      body.value = question?.body ?? '';
      const counter = el('p', 'account__hint admin-counter', charCount([...body.value].length, maxQuestionChars));
      body.addEventListener('input', () => {
        counter.textContent = charCount([...body.value].length, maxQuestionChars);
      });
      const options = el('div', 'admin-options');
      options.setAttribute('role', 'group');
      options.setAttribute('aria-label', ADMIN_COPY.answers);
      const inputs = [0, 1, 2, 3].map((index) => {
        const row = el('label', 'admin-option');
        const radio = el('input');
        radio.type = 'radio';
        radio.name = 'admin-question-correct';
        radio.value = String(index);
        radio.checked = index === (question?.correct ?? 0);
        radio.setAttribute('aria-label', `${ADMIN_COPY.rightAnswer} ${index + 1}`);
        const input = textInput(`admin-question-option-${index + 1}`, question?.options[index] ?? '');
        input.maxLength = maxOptionChars;
        input.placeholder = String(index + 1);
        row.append(radio, input);
        options.append(row);
        return { radio, input };
      });
      const published = el('input');
      published.type = 'checkbox';
      published.id = 'admin-question-published';
      published.checked = question?.published ?? true;
      const publishedLabel = el('label', 'admin-check', ADMIN_COPY.publishedCheck);
      publishedLabel.prepend(published);
      const error = errorLine();
      const actions = el('div', 'card__actions');
      actions.append(
        button(question ? ADMIN_COPY.save : ADMIN_COPY.addQuestion, 'card__button', async () => {
          error.textContent = '';
          const balloon = Number(balloonSelect.value);
          if (!question && byBalloon(balloon).length >= max) return (error.textContent = balloonFull(balloon, max));
          const fields = { body: body.value, options: inputs.map(({ input }) => input.value), correct: Number(inputs.find(({ radio }) => radio.checked)?.radio.value ?? 0), published: published.checked };
          const reply = question ? await api.adminUpdate('questions', { id: question.id, ...fields }) : await api.adminCreate('questions', { balloon, ...fields });
          if (reply.status === 200 || reply.status === 201) return show();
          error.textContent = { full: balloonFull(balloon, max), text: ADMIN_COPY.badQuestion }[reply.body?.error] ?? ADMIN_COPY.failed;
        }),
      );
      if (question) actions.append(button(ADMIN_COPY.cancel, 'card__button card__button--secondary', () => questionForm()));
      side.append(field(ADMIN_COPY.balloon, balloonSelect), field(ADMIN_COPY.question, body), counter, el('div', 'register__label', ADMIN_COPY.answers), options, publishedLabel, error, actions);
    }

    questionForm();
    split.replaceChildren(main, side);
  }

  // --- Settings ----------------------------------------------------------------------------------

  // An ISO time as the datetime-local field shows it (the admin's own time zone), and back.
  const localValue = (iso) => {
    if (!iso) return '';
    const date = new Date(iso);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  };
  const isoValue = (local) => (local ? new Date(local).toISOString() : '');

  function windowLine(settings) {
    const state = windowState(settings, now());
    if (state === 'before') return opensOnLine(settings.opensAt);
    if (state === 'after') return closedOnLine(settings.closesAt);
    return ADMIN_COPY.isOpen;
  }

  async function settingsTab(split) {
    const answer = await api.adminList('settings');
    if (answer.status !== 200) return split.replaceWith(el('p', 'page-note', ADMIN_COPY.offline));
    const { settings } = answer.body;
    const main = el('main', 'page-panel admin-settings');
    const opens = textInput('admin-opens', localValue(settings.opensAt), 'datetime-local');
    const closes = textInput('admin-closes', localValue(settings.closesAt), 'datetime-local');
    const cap = textInput('admin-cap', String(settings.maxTeamMembers), 'number');
    cap.min = '1';
    cap.step = '1';
    const status = el('p', 'admin-status', windowLine(settings));
    status.setAttribute('role', 'status');
    const error = errorLine();
    const actions = el('div', 'card__actions');
    actions.append(
      button(ADMIN_COPY.save, 'card__button', async () => {
        error.textContent = '';
        const done = await api.adminUpdate('settings', { opensAt: isoValue(opens.value), closesAt: isoValue(closes.value), maxTeamMembers: Number(cap.value) });
        if (done.status !== 200) return (error.textContent = done.body?.error === 'window' ? ADMIN_COPY.badWindow : ADMIN_COPY.badSettings);
        status.textContent = `${ADMIN_COPY.saved} ${windowLine(done.body.settings)}`;
      }),
      status,
    );
    main.append(
      el('h1', '', ADMIN_COPY.settingsTitle),
      el('p', 'page-muted', ADMIN_COPY.settingsIntro),
      field(ADMIN_COPY.opensAt, opens),
      field(ADMIN_COPY.closesAt, closes),
      field(ADMIN_COPY.cap, cap, ADMIN_COPY.capHint),
      error,
      actions,
    );
    split.replaceChildren(main);
  }

  // --- Report ------------------------------------------------------------------------------------

  function reportTab(split) {
    const main = el('main', 'page-panel admin-settings');
    const status = el('p', 'admin-status');
    status.setAttribute('role', 'status');
    const download = button(ADMIN_COPY.download, 'card__button', async () => {
      status.textContent = ADMIN_COPY.loading;
      try {
        const response = await fetchFn('/api/report.csv', { credentials: 'same-origin', cache: 'no-store' });
        if (!response.ok) return (status.textContent = reportError(response.status));
        const url = URL.createObjectURL(await response.blob());
        const link = el('a');
        link.href = url;
        link.download = config.report.fileName;
        doc.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        status.textContent = ADMIN_COPY.downloaded;
      } catch {
        status.textContent = ADMIN_COPY.offline;
      }
    });
    main.append(el('h1', '', ADMIN_COPY.reportTitle), el('p', 'page-muted', ADMIN_COPY.reportIntro), download, status, el('p', 'page-muted', ADMIN_COPY.flagNote));
    split.replaceChildren(main);
  }

  const RENDER = { teams: teamsTab, players: playersTab, news: newsTab, questions: questionsTab, settings: settingsTab, report: reportTab };

  async function show() {
    const split = el('div', 'page-split page-split--admin');
    split.append(el('p', 'page-note', ADMIN_COPY.loading));
    root.replaceChildren(header(), split);
    await RENDER[tab](split);
  }

  async function start() {
    const answer = await api.me();
    if (answer.status === 401) {
      me = null;
      root.replaceChildren(header());
      if (await showAccountScreen(doc.body, { api, config, supportEmail: answer.body?.support?.email ?? null, loginOnly: true, doc })) return start();
      return;
    }
    if (answer.status !== 200 || !answer.body?.player) {
      root.replaceChildren(header(), el('p', 'page-note', ADMIN_COPY.offline));
      return;
    }
    me = answer.body;
    if (me.player.role !== 'admin') {
      root.replaceChildren(header(), el('p', 'page-note', ADMIN_COPY.notAdmin));
      return;
    }
    await show();
  }

  await start();
}
