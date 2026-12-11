// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { config } from '../../shared/config.js';
import { showInviteCard } from '../../src/ui/invite-card.js';
import { INVITE_COPY } from '../../src/ui/copy.js';

const TEAM = { id: 't1', name: 'DM Argentina', nickname: 'Los Gauchos', icon: 'compass', color: '#eb8200', members: 4, full: false };
const MINE = { id: 't2', name: 'Drupal', nickname: null, icon: 'anchor', color: '#00a0be' };

let root;
beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});
afterEach(() => root.remove());

const open = (state, extra = {}) => showInviteCard(root, { team: state === 'unknown' ? null : TEAM, state, myTeam: MINE, maxMembers: 20, teams: config.teams, ...extra });
const buttons = () => [...root.querySelectorAll('button')].map((button) => button.textContent);
const text = () => root.querySelector('.card').textContent;
// The cards without a choice: no head, only the line (which labels the dialog) and OK.
const lineOnly = (line) => {
  expect(root.querySelector('.card__title')).toBeNull();
  expect(root.querySelector('.team-tile')).toBeNull();
  const said = root.querySelector('.invite__line');
  expect(said.textContent).toBe(line);
  expect(root.querySelector('.card').getAttribute('aria-labelledby')).toBe(said.id);
};

describe('showInviteCard', () => {
  it('join: the tile, the team name, the invite line, the members, Join and Not now', async () => {
    const shown = open('join');
    expect(root.querySelector('.card-backdrop .card')).not.toBeNull();
    expect(root.querySelector('.team-tile')).not.toBeNull();
    expect(root.querySelector('.card__title').textContent).toBe(INVITE_COPY.title(TEAM));
    expect(root.querySelector('.card__title').textContent).toBe('Join Los Gauchos');
    expect(text()).toContain(INVITE_COPY.invited);
    expect(text()).toContain(INVITE_COPY.members(4, 20));
    expect(buttons()).toEqual([INVITE_COPY.join, INVITE_COPY.notNow]);
    root.querySelector('[data-action="join"]').click();
    await expect(shown).resolves.toBe('join');
    expect(root.querySelector('.card-backdrop')).toBeNull();
  });

  it('join: Not now resolves dismiss', async () => {
    const shown = open('join');
    root.querySelector('[data-action="dismiss"]').click();
    await expect(shown).resolves.toBe('dismiss');
  });

  it('login: the team before the account, Log in or register to join and Not now', async () => {
    const shown = open('login');
    expect(root.querySelector('.card__title').textContent).toBe(INVITE_COPY.title(TEAM));
    expect(text()).toContain(INVITE_COPY.invited);
    expect(buttons()).toEqual([INVITE_COPY.logIn, INVITE_COPY.notNow]);
    root.querySelector('[data-action="login"]').click();
    await expect(shown).resolves.toBe('login');
  });

  it("in-team: names the player's own team, then OK", async () => {
    const shown = open('in-team');
    lineOnly(INVITE_COPY.alreadyIn(MINE));
    expect(text()).toContain("You're already in Drupal. Leave it from the team page first.");
    expect(buttons()).toEqual([INVITE_COPY.ok]);
    root.querySelector('[data-action="dismiss"]').click();
    await expect(shown).resolves.toBe('dismiss');
  });

  it("member: the invite's own team, one line and OK", async () => {
    const shown = open('member');
    lineOnly("You're already in Los Gauchos.");
    expect(buttons()).toEqual([INVITE_COPY.ok]);
    root.querySelector('[data-action="dismiss"]').click();
    await expect(shown).resolves.toBe('dismiss');
  });

  it('in-team without a known team falls back to the unknown line', () => {
    open('in-team', { myTeam: null });
    lineOnly(INVITE_COPY.unknown);
  });

  it('full: one line, then OK', async () => {
    const shown = open('full');
    lineOnly(INVITE_COPY.full);
    expect(buttons()).toEqual([INVITE_COPY.ok]);
    root.querySelector('[data-action="dismiss"]').click();
    await expect(shown).resolves.toBe('dismiss');
  });

  it('unknown: one line, then OK, with no team', async () => {
    const shown = open('unknown');
    lineOnly(INVITE_COPY.unknown);
    expect(buttons()).toEqual([INVITE_COPY.ok]);
    root.querySelector('[data-action="dismiss"]').click();
    await expect(shown).resolves.toBe('dismiss');
  });

  it('unknown after a join answers 404: still no head, though the preview named a team', () => {
    open('unknown', { team: TEAM });
    lineOnly(INVITE_COPY.unknown);
  });

  it('Escape resolves dismiss and stays away from the tank', async () => {
    const shown = open('join');
    let reachedWindow = false;
    const spy = () => (reachedWindow = true);
    window.addEventListener('keydown', spy);
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true }));
    window.removeEventListener('keydown', spy);
    await expect(shown).resolves.toBe('dismiss');
    expect(reachedWindow).toBe(false);
  });

  it('words the card exactly', () => {
    expect(INVITE_COPY.invited).toBe('Your colleagues invited you to their team.');
    expect(INVITE_COPY.members(4, 20)).toBe('4 of 20 members');
    expect(INVITE_COPY.join).toBe('Join');
    expect(INVITE_COPY.notNow).toBe('Not now');
    expect(INVITE_COPY.logIn).toBe('Log in or register to join');
    expect(INVITE_COPY.full).toBe('That team is full. Pick another one.');
    expect(INVITE_COPY.unknown).toBe('That invite link does not work any more. Pick a team from the list.');
    expect(INVITE_COPY.ok).toBe('OK');
  });
});
