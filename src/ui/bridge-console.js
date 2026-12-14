import { BRIDGE } from './copy.js';
import { PORTRAITS } from './note-icons.js';
import { teamIconSvg } from './team-icons.js';
import { sonarBlips, nearestMissing, blipPlace } from '../game/sonar.js';

// The Bridge console (Plan 4f): one panel for the player's identity, drawn from bridgeView's data
// (src/game/bridge-state.js) and the BRIDGE copy. It never calls the server.
//
// variant 'title' (spec 4.1): the header strip (BRIDGE, the status dot and word), the 64 px
// portrait on the team color under scanlines, three lines (the captain's name, the team with its
// icon and rank, the detail) and the footer: a "Team page" link to /team.html for a player with a
// team (not offline), then "Not you? Log out". A guest sees the guest
// portrait, the log-in prompt, Log in (a pill) and Register (a link). The buttons call
// onAction('log-out' | 'login' | 'register'); the owner decides what each means. Names are set as
// text, never as markup. The group's label names the card for screen readers; the uppercase is in
// the copy, so a name is read as a name.
//
// variant 'dive' (spec 4.3 to 4.5), inside the HUD: the sonar dial on the left (role img, one blip
// per piece, placed by src/game/sonar.js from the sub's position and heading, up is ahead; found
// pieces solid in their HUD color and still, the nearest missing one pinging), and a column with
// the 32 px portrait and the captain's name, the team with its icon and RANK N, PIECES 2 / 5, and
// the comms line (aria-live polite). pieces: [{ id, color (a CSS color), position }]; sonar:
// config.hud.sonar; reducedMotion: no flash on a found piece (the sweep and the ping stop through
// the CSS media query). setCollapsed(true) folds everything but the portrait row (the H key).
// relabel() redraws either variant's words in the language in force from its last view, found
// pieces and comms item (a language change, Task 11b).
export function createBridgeConsole(
  root,
  { variant, pieces = [], sonar = null, reducedMotion = false, onAction = () => {}, doc = document, setTimer = setTimeout, clearTimer = clearTimeout },
) {
  const element = doc.createElement('div');
  element.className = `bridge bridge--${variant}`;
  element.setAttribute('role', 'group');
  if (variant === 'dive') return diveConsole();
  element.innerHTML = `
    <div class="bridge__header"><span class="bridge__label"></span><span class="bridge__status"><i class="bridge__dot" aria-hidden="true"></i><span class="bridge__status-word"></span></span></div>
    <div class="bridge__body">
      <span class="bridge__portrait" aria-hidden="true"></span>
      <div class="bridge__lines"></div>
    </div>
    <div class="bridge__footer"></div>`;
  const statusWord = element.querySelector('.bridge__status-word');
  const portrait = element.querySelector('.bridge__portrait');
  const lines = element.querySelector('.bridge__lines');
  const footer = element.querySelector('.bridge__footer');
  root.append(element);

  element.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action]');
    if (button) onAction(button.dataset.action);
  });

  function button(action, label, className) {
    const node = doc.createElement('button');
    node.type = 'button';
    node.className = className;
    node.dataset.action = action;
    node.textContent = label;
    return node;
  }

  function line(className, text, tone = null) {
    const node = doc.createElement('span');
    node.className = className;
    node.textContent = text;
    if (tone) node.dataset.tone = tone;
    return node;
  }

  // The team line: the icon in the text color and the team in capitals with its rank, or NO TEAM YET.
  function teamLine(team) {
    const node = doc.createElement('span');
    node.className = 'bridge__team';
    if (team) node.innerHTML = teamIconSvg(team.icon, 14);
    node.append(doc.createTextNode(team ? BRIDGE.team(team, team.rank ?? null) : BRIDGE.noTeam[0]));
    return node;
  }

  function detailLine(detail) {
    switch (detail.kind) {
      case 'ranked':
        return line('bridge__detail', BRIDGE.ranked(detail.total, detail.gap, detail.next));
      case 'unranked':
        return line('bridge__detail', BRIDGE.unranked);
      case 'no-team':
        return line('bridge__detail', BRIDGE.noTeam[1], 'accent');
      case 'before':
        return line('bridge__detail', BRIDGE.opens(detail.date));
      case 'after':
        return line('bridge__detail', BRIDGE.closedAfter(detail.date));
      default:
        return line('bridge__detail', BRIDGE.offline, 'warn');
    }
  }

  let lastView = null;

  function setView(view) {
    lastView = view;
    const guest = view.state === 'guest';
    element.dataset.state = view.state;
    element.dataset.status = view.status;
    element.classList.toggle('bridge--guest', guest);
    element.setAttribute('aria-label', guest ? BRIDGE.guestCardLabel : BRIDGE.cardLabel);
    statusWord.textContent = BRIDGE.status[view.status];
    portrait.innerHTML = `${PORTRAITS[guest ? 'guest' : 'captain']}<i class="bridge__scanlines"></i>`;
    portrait.style.background = view.team?.color ?? '';
    lines.replaceChildren();
    footer.replaceChildren();
    if (guest) {
      const actions = doc.createElement('span');
      actions.className = 'bridge__guest-actions';
      actions.append(button('login', BRIDGE.guest.logIn, 'bridge__pill'), button('register', BRIDGE.guest.register, 'bridge__link'));
      lines.append(line('bridge__guest-text', BRIDGE.guest.text), actions);
      return;
    }
    lines.append(line('bridge__name', BRIDGE.captain(view.player.name)), teamLine(view.team), detailLine(view.detail));
    // The team page (team.html) is where a player leaves or switches teams; offline it has nothing to load.
    if (view.team && view.state !== 'offline') {
      const teamPage = doc.createElement('a');
      teamPage.className = 'bridge__link bridge__team-page';
      teamPage.href = '/team.html';
      teamPage.textContent = BRIDGE.teamPage;
      footer.append(teamPage);
    }
    footer.append(button('log-out', BRIDGE.logOut, 'bridge__link'));
  }

  function relabel() {
    element.querySelector('.bridge__label').textContent = BRIDGE.label;
    if (lastView) setView(lastView);
  }
  relabel();

  return {
    element,
    setView,
    relabel,
    dispose() {
      element.remove();
    },
  };

  function diveConsole() {
    element.style.setProperty('--sweep-sec', `${sonar.sweepSec}s`);
    element.style.setProperty('--ping-sec', `${sonar.pingSec}s`);
    element.style.setProperty('--flash-ms', `${sonar.flashMs}ms`);
    element.innerHTML = `
      <div class="sonar" role="img"><i class="sonar__sweep" aria-hidden="true"></i></div>
      <div class="bridge__column">
        <div class="bridge__row bridge__row--captain"><span class="bridge__portrait" aria-hidden="true"></span><span class="bridge__name"></span></div>
        <div class="bridge__row bridge__row--team"><span class="bridge__team"></span><span class="bridge__rank"></span></div>
        <div class="bridge__row bridge__row--pieces"><span class="bridge__muted"></span><span class="bridge__count"></span></div>
        <div class="bridge__comms" role="status" aria-live="polite"></div>
      </div>`;
    const dial = element.querySelector('.sonar');
    const portrait = element.querySelector('.bridge__portrait');
    const name = element.querySelector('.bridge__name');
    const teamRow = element.querySelector('.bridge__team');
    const rankTag = element.querySelector('.bridge__rank');
    const count = element.querySelector('.bridge__count');
    const commsLine = element.querySelector('.bridge__comms');
    const blips = new Map();
    for (const piece of pieces) {
      const blip = doc.createElement('span');
      blip.className = 'sonar__blip';
      blip.dataset.piece = String(piece.id);
      blip.dataset.found = 'false';
      blip.style.setProperty('--blip-color', piece.color);
      blip.style.left = '50%';
      blip.style.top = '50%';
      blip.innerHTML = '<i class="sonar__ping" aria-hidden="true"></i><i class="sonar__dot" aria-hidden="true"></i>';
      dial.append(blip);
      blips.set(piece.id, blip);
    }
    root.append(element);

    let team = null;
    let foundIds = [];
    let lastSonarTime = -Infinity;
    let flashTimer = null;
    let commsText = null;
    let commsItem = null;
    let lastView = null;

    function setFound(ids) {
      const fresh = ids.some((id) => !foundIds.includes(id));
      foundIds = [...ids];
      for (const [id, blip] of blips) blip.dataset.found = String(foundIds.includes(id));
      count.textContent = BRIDGE.piecesCount(foundIds.length, pieces.length);
      dial.setAttribute('aria-label', BRIDGE.sonarLabel(foundIds.length, pieces.length));
      if (fresh && !reducedMotion) {
        clearTimer(flashTimer);
        dial.classList.add('is-flash');
        flashTimer = setTimer(() => dial.classList.remove('is-flash'), sonar.flashMs);
      }
    }

    // The sonar follows the sub at most every refreshMs of tank time; a found piece keeps its last
    // place; the nearest missing piece carries the ping.
    function setSonar(sub, time) {
      if ((time - lastSonarTime) * 1000 < sonar.refreshMs) return;
      lastSonarTime = time;
      const placed = sonarBlips(sub, pieces, foundIds, sonar);
      const ping = nearestMissing(placed);
      for (const blip of placed) {
        const node = blips.get(blip.id);
        node.dataset.ping = String(blip.id === ping);
        if (blip.found) continue;
        const { left, top } = blipPlace(blip);
        node.style.left = `${left}%`;
        node.style.top = `${top}%`;
      }
    }

    function commsFor(item) {
      if (item.kind === 'event') {
        const { event } = item;
        if (event.type === 'started') return BRIDGE.comms.started(event.name);
        if (event.type === 'finished') return BRIDGE.comms.finished(event.name, event.score);
        return team ? BRIDGE.comms.rankUp(team, event.rank) : null;
      }
      switch (item.kind) {
        case 'gap':
          return BRIDGE.comms.gap(item.gap, item.next);
        case 'top':
          return BRIDGE.comms.top;
        case 'no-points':
          return BRIDGE.comms.noPoints(item.team);
        case 'no-team':
          return BRIDGE.comms.noTeam;
        case 'practice':
          return BRIDGE.comms.practice;
        default:
          return BRIDGE.comms.guest;
      }
    }

    // item: { kind: 'event', event } or a defaultComms result (src/game/comms.js); null clears.
    function setComms(item) {
      commsItem = item;
      const line = item ? commsFor(item) : null;
      const text = line ? `${BRIDGE.comms.prefix}${line}` : '';
      if (text === commsText) return;
      commsText = text;
      commsLine.textContent = text;
    }

    function setView(view) {
      lastView = view;
      const guest = view.state === 'guest';
      team = view.team;
      element.dataset.state = view.state;
      element.classList.toggle('bridge--guest', guest);
      portrait.innerHTML = PORTRAITS[guest ? 'guest' : 'captain'];
      portrait.style.background = view.team?.color ?? '';
      name.textContent = guest ? BRIDGE.guest.name : BRIDGE.captain(view.player.name);
      teamRow.replaceChildren();
      if (!guest) {
        if (view.team) teamRow.innerHTML = teamIconSvg(view.team.icon, 12);
        teamRow.append(doc.createTextNode(view.team ? BRIDGE.team(view.team, null) : BRIDGE.noTeam[0]));
      }
      rankTag.textContent = view.team?.rank ? BRIDGE.rank(view.team.rank) : '';
    }

    function relabel() {
      element.setAttribute('aria-label', BRIDGE.diveLabel);
      element.querySelector('.bridge__muted').textContent = BRIDGE.pieces;
      count.textContent = BRIDGE.piecesCount(foundIds.length, pieces.length);
      dial.setAttribute('aria-label', BRIDGE.sonarLabel(foundIds.length, pieces.length));
      if (lastView) setView(lastView);
      if (commsItem) {
        commsText = null;
        setComms(commsItem);
      }
    }

    relabel();
    setFound([]);
    return {
      element,
      setView,
      setFound,
      setSonar,
      setComms,
      relabel,
      setCollapsed(collapsed) {
        element.classList.toggle('is-collapsed', collapsed);
      },
      dispose() {
        clearTimer(flashTimer);
        element.remove();
      },
    };
  }
}
