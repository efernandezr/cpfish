import {
  TEAM_PAGE_COPY,
  TITLE_COPY,
  shareFallbackLine,
  confirmLabel,
  formatScore,
  ofTotal,
  nicknameHint,
  nicknameError,
  membersCount,
  teamBehindLine,
  shareCopiesLine,
  SHARE_COPY,
  inviteText,
  diveTime,
} from '../ui/copy.js';
import { teamTile } from '../ui/team-icons.js';
import { copyText, flashCopied, LINK_ICON } from '../ui/share.js';
import { showAccountScreen } from '../ui/account-screen.js';
import { createLanguagePill } from '../ui/language-pill.js';
import { switchLanguage } from '../ui/language-switch.js';
import { language as pageLanguage, onLanguageChange } from '../ui/lang/index.js';
import { browserStorage, browserSession, clearMe, markQuickReturn } from '../net/session.js';
import { inviteLink } from '../../shared/invite-code.js';
import { teamDisplayName, teamSubName, cleanTeamName, validNickname } from '../../shared/team-rules.js';

// The team page, team.html (Plan 4 spec 4.3, mockups 13 and 14), a plain page without three.js.
// Every member sees the roster (left) and the team's tile, names, three stat tiles, the behind line
// and Copy invite link and Leave team (right). The captain also sees Make captain and Remove on every other row (a second
// click confirms either) and Edit nickname. Without a session the Account card opens first; a
// player without a team gets a line pointing back to the game. api: src/net/api.js; config: the
// shared config; copy: the clipboard helper (a fake in tests); storage: the game's localStorage, where
// a leave clears the kept `me`; tabStorage: the tab's sessionStorage, where Back to the game and a
// leave mark the quick return (src/net/session.js). Resolves once the first view shows.
// A language change (the header's pill, Task 11b) redraws the page in place from the answers it
// has, with no new request: the nickname typed so far and the focus on the pill stay.
export async function mountTeamPage(
  root,
  {
    api,
    config,
    copy = copyText,
    doc = document,
    origin = doc.defaultView?.location?.origin ?? window.location.origin,
    navigate = (url) => {
      doc.defaultView.location.href = url;
    },
    storage = browserStorage(),
    tabStorage = browserSession(),
    language = pageLanguage,
    onPickLanguage = (code) => switchLanguage(code, { storage: browserStorage(), location: doc.defaultView.location, history: doc.defaultView.history, doc, languages: config.languages }),
  },
) {
  doc.title = TEAM_PAGE_COPY.pageTitle;
  root.className = 'page-shell';
  // What the page shows, drawn again on a language change: the header's player (or null), a
  // TEAM_PAGE_COPY key for the note line, and the `me` and members answers for the full view.
  let view = { player: null, noteKey: null, me: null, data: null };

  function header(player) {
    const bar = doc.createElement('header');
    bar.className = 'page-header';
    const logo = doc.createElement('img');
    logo.className = 'page-header__logo';
    logo.src = config.brand.gameLogo;
    logo.alt = TITLE_COPY.name;
    const back = doc.createElement('a');
    back.className = 'page-header__link';
    back.href = '/';
    back.textContent = TEAM_PAGE_COPY.back;
    // The game opens on the menu at its first frame, without the loading banner (main.js).
    back.addEventListener('click', () => markQuickReturn(tabStorage, config.net.storageKeys.quickReturn));
    bar.append(logo, back);
    const pillSlot = doc.createElement('span');
    pillSlot.className = 'page-header__language';
    createLanguagePill(pillSlot, { current: language, languages: config.languages.supported, onPick: onPickLanguage, doc });
    bar.append(pillSlot);
    if (player) {
      const who = doc.createElement('span');
      who.className = 'page-header__who';
      who.append(`${player.name} `);
      const out = doc.createElement('button');
      out.type = 'button';
      out.className = 'page-header__out';
      out.textContent = TEAM_PAGE_COPY.logOut;
      out.addEventListener('click', async () => {
        await api.logout();
        await render();
      });
      who.append(out);
      bar.append(who);
    }
    return bar;
  }

  function note(text) {
    const line = doc.createElement('p');
    line.className = 'page-note';
    line.setAttribute('role', 'status');
    line.textContent = text;
    return line;
  }

  function statTile(label, value, small = '') {
    const tile = doc.createElement('div');
    tile.className = 'page-stat';
    const name = doc.createElement('span');
    name.className = 'page-stat__label';
    name.textContent = label;
    const number = doc.createElement('span');
    number.className = 'page-stat__value';
    number.textContent = value;
    if (small) {
      const rest = doc.createElement('span');
      rest.className = 'page-stat__small';
      rest.textContent = small;
      number.append(rest);
    }
    tile.append(name, number);
    return tile;
  }

  // A link-styled action that asks for a second click before it runs.
  function confirmLink(label, className, run) {
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = `page-action ${className}`;
    button.textContent = label;
    let armed = false;
    button.addEventListener('click', async () => {
      if (!armed) {
        armed = true;
        button.textContent = confirmLabel(label);
        return;
      }
      button.disabled = true;
      await run();
    });
    return button;
  }

  function roster(me, data, isCaptain) {
    const main = doc.createElement('main');
    main.className = 'page-panel page-panel--list';
    const head = doc.createElement('div');
    head.className = 'page-panel__head';
    const title = doc.createElement('h2');
    title.textContent = TEAM_PAGE_COPY.members;
    const count = doc.createElement('span');
    count.className = 'page-muted';
    count.textContent = membersCount(data.members.length, me.settings.maxTeamMembers, data.members.filter((member) => member.finished).length);
    head.append(title, count);
    const table = doc.createElement('table');
    table.className = 'page-table';
    const headings = [TEAM_PAGE_COPY.name, TEAM_PAGE_COPY.finished, TEAM_PAGE_COPY.bestScore, TEAM_PAGE_COPY.lastDive, ...(isCaptain ? [''] : [])];
    const headRow = table.createTHead().insertRow();
    for (const text of headings) {
      const cell = doc.createElement('th');
      cell.scope = 'col';
      cell.textContent = text;
      headRow.append(cell);
    }
    // A Remove or Make captain the server refused (the player left, the call failed) says so here and
    // keeps the roster as it is; a call that worked shows the fresh roster.
    const error = doc.createElement('p');
    error.className = 'account__error';
    error.setAttribute('role', 'alert');
    const act = (call) => async () => {
      error.textContent = '';
      const answer = await call();
      if (answer.status === 204 || answer.status === 200) return render();
      error.textContent = TEAM_PAGE_COPY.failed;
    };
    const body = table.createTBody();
    for (const member of data.members) {
      const row = body.insertRow();
      const you = member.id === me.player.id;
      if (you) row.className = 'is-you';
      const name = row.insertCell();
      name.append(member.name);
      const tag = member.id === data.team.captainId ? TEAM_PAGE_COPY.captainTag : you ? TEAM_PAGE_COPY.youTag : '';
      if (tag) {
        const label = doc.createElement('span');
        label.className = 'page-tag';
        label.textContent = tag;
        name.append(' ', label);
      }
      const finished = row.insertCell();
      finished.textContent = member.finished ? TEAM_PAGE_COPY.yes : TEAM_PAGE_COPY.no;
      finished.className = member.finished ? 'page-yes' : 'page-muted';
      const best = row.insertCell();
      best.className = 'page-num';
      best.textContent = member.bestScore === null ? '' : formatScore(member.bestScore);
      const last = row.insertCell();
      last.className = 'page-muted';
      last.textContent = member.lastDiveAt ? diveTime(member.lastDiveAt) : TEAM_PAGE_COPY.notYet;
      if (isCaptain) {
        const actions = row.insertCell();
        actions.className = 'page-actions';
        if (member.id !== me.player.id) {
          actions.append(
            confirmLink(TEAM_PAGE_COPY.makeCaptain, 'page-action--captain', act(() => api.makeCaptain(member.id))),
            confirmLink(TEAM_PAGE_COPY.remove, 'page-action--remove', act(() => api.removeMember(member.id))),
          );
        }
      }
    }
    main.append(head, table, error);
    return main;
  }

  function nicknameForm(team) {
    const { teams } = config;
    const form = doc.createElement('form');
    form.className = 'page-form';
    form.noValidate = true;
    form.innerHTML = `
      <label class="register__label" for="team-nickname"></label>
      <div class="page-form__row"><input class="register__field" id="team-nickname" name="nickname" type="text" spellcheck="false" />
        <button type="submit" class="card__button"></button></div>
      <p class="account__hint"></p>
      <p class="account__error" role="alert"></p>
      <p class="account__hint page-form__note"></p>`;
    form.querySelector('label').textContent = TEAM_PAGE_COPY.nicknameLabel;
    const field = form.elements.nickname;
    field.value = team.nickname ?? '';
    form.querySelector('button').textContent = TEAM_PAGE_COPY.save;
    const [hint, captainNote] = form.querySelectorAll('.account__hint');
    hint.textContent = nicknameHint(teams.nicknameMin, teams.nicknameMax, team.name);
    captainNote.textContent = TEAM_PAGE_COPY.captainNote;
    const error = form.querySelector('.account__error');
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      error.textContent = '';
      const clean = cleanTeamName(field.value);
      if (!validNickname(clean, config)) {
        error.textContent = nicknameError(teams.nicknameMin, teams.nicknameMax);
        return;
      }
      const answer = await api.setNickname(clean);
      if (answer.status === 200) {
        await render();
        return;
      }
      error.textContent = answer.body?.error === 'nickname-taken' ? TEAM_PAGE_COPY.nicknameTaken : answer.body?.error === 'nickname' ? nicknameError(teams.nicknameMin, teams.nicknameMax) : TEAM_PAGE_COPY.failed;
    });
    return form;
  }

  function side(me, data, isCaptain) {
    const team = { ...data.team, ...me.team, rank: data.rank, total: data.total };
    const aside = doc.createElement('aside');
    aside.className = 'page-panel page-panel--side';
    const identity = doc.createElement('div');
    identity.className = 'page-team';
    const names = doc.createElement('span');
    names.className = 'page-team__names';
    const big = doc.createElement('span');
    big.className = 'page-team__nickname';
    big.textContent = teamDisplayName(team);
    const small = doc.createElement('span');
    small.className = 'page-team__name';
    small.textContent = teamSubName(team);
    names.append(big, small);
    identity.append(teamTile(team, 72, { tileInk: config.teams.tileInk, doc }), names);
    const stats = doc.createElement('div');
    stats.className = 'page-stats';
    stats.append(
      statTile(TEAM_PAGE_COPY.rank, team.rank === null ? TEAM_PAGE_COPY.none : String(team.rank)),
      statTile(TEAM_PAGE_COPY.total, team.rank === null ? TEAM_PAGE_COPY.none : formatScore(team.total)),
      statTile(TEAM_PAGE_COPY.members, String(data.members.length), ofTotal(me.settings.maxTeamMembers)),
    );
    stats.firstChild.classList.add('is-rank');
    const behind = doc.createElement('p');
    behind.className = 'page-muted page-behind';
    behind.textContent = teamBehindLine(team);
    aside.append(identity, stats, behind);
    if (isCaptain) aside.append(nicknameForm(team));
    const text = inviteText(team, inviteLink(origin, team.inviteCode));
    const share = doc.createElement('div');
    share.className = 'page-share';
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'card__button card__button--secondary card__button--icon page-share__button';
    button.innerHTML = LINK_ICON;
    button.append(TEAM_PAGE_COPY.invite);
    const copies = doc.createElement('span');
    copies.className = 'page-muted page-share__text';
    copies.textContent = shareCopiesLine(text);
    button.addEventListener('click', async () => {
      if (await copy(text, { doc })) flashCopied(button, { label: SHARE_COPY.linkCopied, ms: config.hud.toastMs, doc });
      else copies.textContent = shareFallbackLine(text);
    });
    share.append(button, copies);
    aside.append(share);
    const leaveError = doc.createElement('p');
    leaveError.className = 'account__error';
    leaveError.setAttribute('role', 'alert');
    const leave = doc.createElement('button');
    leave.type = 'button';
    leave.className = 'page-action page-action--remove page-leave';
    leave.textContent = TEAM_PAGE_COPY.leave;
    let armed = false;
    leave.addEventListener('click', async () => {
      if (!armed) {
        armed = true;
        leave.textContent = TEAM_PAGE_COPY.leaveConfirm;
        return;
      }
      leave.disabled = true;
      leaveError.textContent = '';
      const answer = await api.leaveTeam();
      if (answer.status === 204 || answer.status === 200) {
        // The game's kept copy of `me` still names the team: without it the game waits for a fresh
        // `me` and lands on step 3 of the first run (onboarding spec 4.1).
        clearMe(storage, config.net.storageKeys.me);
        markQuickReturn(tabStorage, config.net.storageKeys.quickReturn);
        navigate('/');
        return;
      }
      leaveError.textContent = TEAM_PAGE_COPY.failed;
      leave.disabled = false;
      armed = false;
      leave.textContent = TEAM_PAGE_COPY.leave;
    });
    aside.append(leave, leaveError);
    return aside;
  }

  function draw() {
    const parts = [header(view.player)];
    if (view.noteKey) parts.push(note(TEAM_PAGE_COPY[view.noteKey]));
    if (view.data) {
      const isCaptain = view.data.team.captainId === view.me.player.id;
      const split = doc.createElement('div');
      split.className = 'page-split';
      split.append(roster(view.me, view.data, isCaptain), side(view.me, view.data, isCaptain));
      parts.push(split);
    }
    root.replaceChildren(...parts);
  }

  function show(next) {
    view = { player: null, noteKey: null, me: null, data: null, ...next };
    draw();
  }

  async function render() {
    show({ noteKey: 'loading' });
    const me = await api.me();
    if (me.status === 401) {
      show({});
      const signedIn = await showAccountScreen(doc.body, { api, config, supportEmail: me.body?.support?.email ?? null, doc });
      if (signedIn) return render();
      show({ noteKey: 'noTeam' });
      return;
    }
    if (me.status !== 200 || !me.body?.player) return show({ noteKey: 'offline' });
    if (!me.body.team) return show({ player: me.body.player, noteKey: 'noTeam' });
    const data = await api.teamMembers();
    if (data.status !== 200 || !data.body?.team) return show({ player: me.body.player, noteKey: 'offline' });
    show({ player: me.body.player, me: me.body, data: data.body });
  }

  onLanguageChange((code) => {
    language = code;
    doc.title = TEAM_PAGE_COPY.pageTitle;
    if (!root.isConnected) return;
    const pillFocused = Boolean(doc.activeElement?.closest?.('.page-header .language'));
    const typed = root.querySelector('#team-nickname')?.value;
    draw();
    const field = root.querySelector('#team-nickname');
    if (field && typed !== undefined) field.value = typed;
    if (pillFocused) root.querySelector('.page-header .language__button')?.focus();
  });

  await render();
}
