// Team rules (Plan 4 spec 4.3), one rule for the admin page, the captain's page and the server.
// Names and nicknames follow the player name rules (shared/names.js): Unicode NFC, trimmed, every
// run of white space one space, no control or format characters, uniqueness on the lower-cased
// key. Pure: no pg, no DOM. config: the shared config (its `teams` entry).
import { cleanName, nameKey } from './names.js';
import { TEAM_ICON_IDS } from './team-icons.js';

export const cleanTeamName = cleanName;
export const teamNameKey = nameKey;

function fits(text, min, max) {
  if (typeof text !== 'string') return false;
  const length = [...text].length;
  return length >= min && length <= max && !/[\p{Cc}\p{Cf}]/u.test(text);
}

// A clean functional name (DM Argentina) of teams.nameMin to nameMax characters.
export function validTeamName(name, { teams }) {
  return fits(name, teams.nameMin, teams.nameMax);
}

// A clean nickname (Los Gauchos) of teams.nicknameMin to nicknameMax characters.
export function validNickname(nickname, { teams }) {
  return fits(nickname, teams.nicknameMin, teams.nicknameMax);
}

export function validIcon(icon) {
  return TEAM_ICON_IDS.includes(icon);
}

// One of teams.colors, exactly as listed (lower-case hex).
export function validColor(color, { teams }) {
  return teams.colors.includes(color);
}

// The name shown large: the nickname, or the functional name while the team has none. sub is the
// small line under it: the functional name under a nickname, nothing otherwise.
export function teamDisplayName(team) {
  return team?.nickname || team?.name || '';
}

export function teamSubName(team) {
  return team?.nickname ? team.name : '';
}
