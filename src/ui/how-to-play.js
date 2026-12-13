// How to play (revision 8a): one screen over the dimmed
// tank, no steps. The mission card on the left (the videos, the extra points as three chips), Steer
// the sub and How you win on the right. The footer holds the player line on the left and Back plus
// one orange button on the right: Dive in when logged in, Log in when logged out.
//
// showHowToPlay(root, model, options) resolves one id and removes the screen:
//   'dive'   Dive in (first-dive and menu-in; the title loop starts a dive as Start does), or
//            Start my first dive (first-run)
//   'login'  Log in (menu-out; the title loop opens the Account card on that tab)
//   'menu'   Go to the menu (first-run with the window closed)
//   'close'  Back, or Escape in every state (the title loop returns to the menu)
// model: { state, player, team, config, progress, closedLine }: state is 'first-dive' (START DIVE
// before a first dive), 'menu-in', 'menu-out' (from the menu) or 'first-run' (step 4 of the first
// run, onboarding spec 4.3); player and team come from `me` (null without, then the footer shows no
// player line); config gives scoring, teams.tileInk and brand (gameLogo, howToPlayArt). progress:
// { step, total } draws the first run's progress line under the footer (every earlier step done); closedLine: the
// title's opens on or closed on line, shown above the actions, with Go to the menu in place of
// the first dive. The opening focus is on the orange button. options: { doc }.
import { HOW_TO_PLAY, CONTROLS_KEYS, missionPoints, divingFor } from './copy.js';
import { teamTile } from './team-icons.js';
import { progressLine } from './first-run.js';
import { teamDisplayName, teamSubName } from '../../shared/team-rules.js';

// Stroke icons on a 24 px grid as the handoff draws them (game code, never from the server).
const icon = (size, paths) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths
    .map((d) => `<path d="${d}"/>`)
    .join('')}</svg>`;

const CHIP_ICONS = {
  rings: icon(18, ['M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16', 'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8']),
  bugs: icon(18, ['M8 9a4 4 0 0 1 8 0v5a4 4 0 0 1-8 0z', 'M12 9v9M4 10l4 1M20 10l-4 1M4 17l4-2M20 17l-4-2M9 5L7 3M15 5l2-2']),
  quiz: icon(18, ['M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7z', 'M10 8a2 2 0 1 1 3 1.7c-.6.4-1 .8-1 1.5', 'M12 14h.01']),
};

const WIN_ICONS = {
  videos: icon(22, ['M8 5v14l11-7z']),
  extras: icon(22, ['M12 5v14M5 12h14']),
  team: icon(22, ['M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M9 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8', 'M22 20v-2a4 4 0 0 0-3-3.9', 'M16 3.1a4 4 0 0 1 0 7.8']),
};

function el(doc, tag, className, text) {
  const node = doc.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function art(doc, src) {
  const box = el(doc, 'div', 'howto__art');
  const img = doc.createElement('img');
  img.alt = '';
  img.setAttribute('src', src);
  box.append(img);
  return box;
}

function missionCard(config, doc) {
  const { mission } = HOW_TO_PLAY;
  const card = el(doc, 'section', 'howto__card howto__card--mission');
  card.dataset.card = 'mission';
  const body = el(doc, 'div', 'howto__body');
  const head = el(doc, 'div', 'howto__mission-head');
  head.append(el(doc, 'h3', 'howto__mission-title', mission.head), el(doc, 'span', 'howto__pill', missionPoints(config.scoring)));
  const extras = el(doc, 'div', 'howto__extras');
  extras.append(el(doc, 'span', 'howto__extras-label', mission.extrasLabel));
  for (const item of mission.extras) {
    const chip = el(doc, 'span', `howto__chip howto__chip--${item.id}`);
    chip.dataset.chip = item.id;
    const badge = el(doc, 'span', 'howto__chip-icon');
    badge.innerHTML = CHIP_ICONS[item.id];
    chip.append(badge, el(doc, 'strong', 'howto__chip-name', item.name));
    extras.append(chip);
  }
  const words = el(doc, 'div', 'howto__mission-words');
  words.append(head, el(doc, 'p', 'howto__mission-text', mission.text));
  body.append(words, extras);
  card.append(art(doc, config.brand.howToPlayArt.mission), body);
  return card;
}

function steerCard(doc) {
  const card = el(doc, 'section', 'howto__card howto__card--steer');
  card.dataset.card = 'steer';
  const grid = el(doc, 'div', 'howto__keys');
  for (const id of HOW_TO_PLAY.controls) {
    const group = CONTROLS_KEYS.find((g) => g.id === id);
    const row = el(doc, 'div', 'howto__row');
    row.dataset.row = id;
    const caps = el(doc, 'span', 'howto__caps');
    for (const cap of group.howToKeys ?? group.keys) caps.append(el(doc, 'kbd', 'howto__cap', cap));
    row.append(caps, el(doc, 'span', 'howto__label', group.howToLabel));
    grid.append(row);
  }
  card.append(el(doc, 'h3', 'howto__card-title', HOW_TO_PLAY.steerTitle), grid);
  return card;
}

function winCard(config, doc) {
  const card = el(doc, 'section', 'howto__card howto__card--win');
  card.dataset.card = 'win';
  const body = el(doc, 'div', 'howto__body');
  body.append(el(doc, 'h3', 'howto__card-title', HOW_TO_PLAY.winTitle));
  for (const item of HOW_TO_PLAY.wins) {
    const row = el(doc, 'div', `howto__win howto__win--${item.id}`);
    row.dataset.row = item.id;
    const tile = el(doc, 'span', 'howto__win-icon');
    tile.innerHTML = WIN_ICONS[item.id];
    row.append(tile, el(doc, 'strong', 'howto__win-head', item.head));
    body.append(row);
  }
  card.append(art(doc, config.brand.howToPlayArt.win), body);
  return card;
}

export function showHowToPlay(root, { state, player = null, team = null, config, progress = null, closedLine = null }, { doc = document } = {}) {
  const { title, buttons, needAccount, playerSeparator } = HOW_TO_PLAY;
  const screen = el(doc, 'div', 'howto');
  screen.innerHTML = `
    <div class="howto__dialog" role="dialog" aria-modal="true" aria-labelledby="howto-title">
      <header class="howto__header">
        <img class="howto__logo" alt="" />
        <h2 class="howto__title" id="howto-title"></h2>
      </header>
      <div class="howto__content"><div class="howto__side"></div></div>
      <footer class="howto__footer">
        <div class="howto__player"></div>
        <div class="howto__actions"></div>
      </footer>
    </div>`;
  screen.querySelector('.howto__logo').setAttribute('src', config.brand.gameLogo);
  screen.querySelector('.howto__title').textContent = title;
  const side = screen.querySelector('.howto__side');
  side.before(missionCard(config, doc));
  side.append(steerCard(doc), winCard(config, doc));

  const playerLine = screen.querySelector('.howto__player');
  if (state === 'menu-out') {
    playerLine.textContent = needAccount;
  } else if (player && team) {
    playerLine.append(teamTile(team, 32, { tileInk: config.teams.tileInk, doc }));
    const words = el(doc, 'span', 'howto__diving');
    words.append(el(doc, 'strong', 'howto__diving-line', divingFor(player.name, teamDisplayName(team))));
    const sub = teamSubName(team);
    if (sub) words.append(el(doc, 'span', 'howto__diving-sub', `${playerSeparator}${sub}`));
    playerLine.append(words);
  }

  let resolveChoice;
  const choice = new Promise((resolve) => {
    resolveChoice = resolve;
  });
  function finish(id) {
    doc.removeEventListener('keydown', onKeydown);
    screen.remove();
    resolveChoice(id);
  }
  function onKeydown(event) {
    if (event.code !== 'Escape') return;
    // A card opened over the screen owns Escape while it is up (the same guard as the first run's
    // shell).
    if (root.querySelector(':scope > .card-backdrop')) return;
    // Stops the same key reaching input.js on window (the same reason as in cards.js).
    event.stopPropagation();
    finish('close');
  }

  const actions = screen.querySelector('.howto__actions');
  const firstRun = state === 'first-run';
  const primary = state === 'menu-out' ? 'login' : firstRun && closedLine ? 'menu' : 'dive';
  const labels = { close: buttons.back, login: buttons.login, menu: buttons.toMenu, dive: firstRun ? buttons.startFirstRunDive : buttons.dive };
  if (firstRun && closedLine) {
    const closed = el(doc, 'p', 'howto__closed', closedLine);
    closed.setAttribute('role', 'status');
    actions.before(closed);
    screen.classList.add('howto--closed');
  }
  if (progress) {
    screen.querySelector('.howto__dialog').append(progressLine(progress.step, progress.total, { doc }));
  }
  for (const id of ['close', primary]) {
    const button = doc.createElement('button');
    button.type = 'button';
    button.dataset.id = id;
    button.textContent = labels[id];
    button.className = `howto__button ${id === primary ? 'howto__button--primary' : 'howto__button--secondary'}`;
    button.addEventListener('click', () => finish(id));
    actions.append(button);
  }

  doc.addEventListener('keydown', onKeydown);
  root.append(screen);
  actions.querySelector(`[data-id="${primary}"]`).focus();
  return choice;
}
