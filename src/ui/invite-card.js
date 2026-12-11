import { INVITE_COPY } from './copy.js';
import { teamTile } from './team-icons.js';

let inviteCount = 0;

// The invite card (team invites spec, Game (title flow)): shown before the title when the page
// was opened from a ?join= link. state comes from inviteState (src/game/invite.js):
// - 'join' and 'login': the team's tile and name, "invited you", its members of maxMembers, then
//   Join (resolves 'join') or "Log in or register to join" (resolves 'login'), and Not now.
// - 'in-team' (the line names the player's own team, myTeam), 'member' (the invite's own team),
//   'full' and 'unknown': one line,
//   which labels the dialog, and OK. No tile and no title: these cards offer no Join.
// OK, Not now and Escape resolve 'dismiss'. teams: config.teams (tileInk); maxMembers: the cap
// from `me` (the members line hides without it).
export function showInviteCard(root, { team, state, myTeam = null, maxMembers = null, teams, doc = document }) {
  return new Promise((resolve) => {
    inviteCount += 1;
    const id = `invite-${inviteCount}`;
    const backdrop = doc.createElement('div');
    backdrop.className = 'card-backdrop';
    const card = doc.createElement('div');
    card.className = 'card invite';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    backdrop.append(card);

    const offer = state === 'join' || state === 'login';
    if (offer) {
      const head = doc.createElement('div');
      head.className = 'invite__head';
      const title = doc.createElement('h2');
      title.className = 'card__title';
      title.id = `${id}-title`;
      title.textContent = INVITE_COPY.title(team);
      head.append(teamTile(team, 56, { tileInk: teams.tileInk, doc }), title);
      card.append(head);
      card.setAttribute('aria-labelledby', title.id);
    }

    const line = (text, className = 'invite__line') => {
      const p = doc.createElement('p');
      p.className = className;
      p.textContent = text;
      card.append(p);
      return p;
    };
    if (offer) {
      line(INVITE_COPY.invited);
      if (Number.isInteger(team.members) && Number.isInteger(maxMembers)) line(INVITE_COPY.members(team.members, maxMembers), 'invite__line invite__members');
    } else {
      const reason = {
        'in-team': myTeam ? INVITE_COPY.alreadyIn(myTeam) : INVITE_COPY.unknown,
        member: INVITE_COPY.member(team),
        full: INVITE_COPY.full,
      }[state] ?? INVITE_COPY.unknown;
      const said = line(reason);
      said.id = `${id}-line`;
      card.setAttribute('aria-labelledby', said.id);
    }

    const actions = doc.createElement('div');
    actions.className = 'card__actions';
    const button = (text, action, secondary = false) => {
      const element = doc.createElement('button');
      element.type = 'button';
      element.className = secondary ? 'card__button card__button--secondary' : 'card__button';
      element.dataset.action = action;
      element.textContent = text;
      element.addEventListener('click', () => finish(action), { once: true });
      actions.append(element);
      return element;
    };
    let first;
    if (state === 'join') first = button(INVITE_COPY.join, 'join');
    else if (state === 'login') first = button(INVITE_COPY.logIn, 'login');
    else first = button(INVITE_COPY.ok, 'dismiss');
    if (offer) button(INVITE_COPY.notNow, 'dismiss', true);
    card.append(actions);

    let done = false;
    function finish(result) {
      if (done) return;
      done = true;
      doc.removeEventListener('keydown', onKeydown);
      backdrop.remove();
      resolve(result);
    }

    function onKeydown(event) {
      if (event.code !== 'Escape') return;
      // The tank's own Escape (pause) must not see this one.
      event.stopPropagation();
      finish('dismiss');
    }

    doc.addEventListener('keydown', onKeydown);
    root.append(backdrop);
    first.focus();
  });
}
