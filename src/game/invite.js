// Invite links in the game (team invites spec, Game (title flow)). Pure: no DOM, no storage.
import { normalizeInviteCode } from '../../shared/invite-code.js';

// A part that does not decode (a stray %) stays as written, so no address can stop the boot.
function decode(text) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

// The `join` parameter of a page address's search string (`?join=k7qm2p&debug`): the code,
// normalized (null when there is none or it is not a code), and the search string without any
// `join`, the other parameters kept as written ('' when none remain). The parts are split by hand
// so a bare flag such as `debug` stays `debug` (URLSearchParams would write `debug=`).
export function takeJoinCode(search) {
  const text = typeof search === 'string' ? search.replace(/^\?/, '') : '';
  let code = null;
  const kept = [];
  for (const part of text.split('&')) {
    if (part === '') continue;
    const [rawKey, ...rest] = part.split('=');
    if (decode(rawKey) === 'join') {
      if (code === null) code = normalizeInviteCode(decode(rest.join('=').replace(/\+/g, ' ')));
      continue;
    }
    kept.push(part);
  }
  return { code, search: kept.length ? `?${kept.join('&')}` : '' };
}

// Which invite card to show. account: the game's account (mode 'in' or 'out', me.team); preview:
// the invite answer's team, or null when the code names no team. The checks run in this order:
// an unknown code, the player's own team (member, even when it is full), a full team, a player
// logged out, a player already in another team, then Join.
export function inviteState({ account, preview }) {
  if (!preview) return 'unknown';
  if (account?.me?.team?.id === preview.id) return 'member';
  if (preview.full) return 'full';
  if (account?.mode === 'out') return 'login';
  if (account?.me?.team) return 'in-team';
  return 'join';
}
