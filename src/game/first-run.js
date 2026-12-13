// The first run's rules (onboarding spec section 4). Pure: no DOM, no storage. A new player gets
// four steps after the loading screen; everyone else goes to the title.
export const FIRST_RUN_STEPS = { welcome: 1, you: 2, team: 3, howto: 4, total: 4 };

// Where the game begins. mode: the account's state ('in', 'out' or 'offline'); marked: the
// browser's first-run mark; heldPlayer: the browser once held a player (the cached `me`). The
// session decides before the mark: a logged-in player with no team lands on step 3.
export function firstRunStart({ mode, hasTeam, marked, heldPlayer }) {
  if (!['in', 'out', 'offline'].includes(mode)) throw new Error(`Unknown account mode: ${mode}`);
  if (mode === 'offline') return 'title';
  if (mode === 'in') return hasTeam ? 'title' : 'team';
  return marked || heldPlayer ? 'title' : 'welcome';
}

// After the account is made or logged in. invite: an inviteState answer worked out with the fresh
// account, or null.
export function afterAccount({ hasTeam, invite }) {
  if (hasTeam) return invite ? 'invite-card' : 'title';
  return invite === 'join' ? 'join' : 'team';
}

// The note step 3 shows above its list for an invite that cannot be used.
export function teamNote(invite) {
  return invite === 'full' || invite === 'unknown' ? invite : null;
}

export function afterTeam({ marked }) {
  return marked ? 'title' : 'howto';
}

// Register is the tab for a browser that never held a player and never finished the first run.
export function accountTab({ marked, heldPlayer }) {
  return marked || heldPlayer ? 'login' : 'register';
}

export function howToPlayFirst({ marked }) {
  return !marked;
}

// The game opens the title at once, before `me` answers, only when the copy of `me` kept from the
// last visit holds a player and a team (PF11): such a browser never gets the first run.
export function opensTitleAtOnce(bootMe) {
  return Boolean(bootMe?.player && bootMe?.team);
}

// What an api.joinByCode answer ({ status, body }) means: joined, already in a team, a full team,
// an unknown code (and every other refusal), or offline (no answer, or a server error) where the
// code is kept for a later title.
export function joinOutcome(answer) {
  const status = answer?.status ?? 0;
  if (status === 0 || status >= 500) return 'offline';
  if (status === 200 && answer.body?.team) return 'joined';
  const error = answer.body?.error;
  if (error === 'in-team') return 'in-team';
  if (error === 'full') return 'full';
  return 'unknown';
}

// Where the first run goes after a join by an invite code (step 2 of an invitee). markedAtStart: the
// mark as the first run began (the join itself marks the browser). note: the line step 3 shows;
// keepCode: the code stays for a later title.
export function afterJoin(outcome, { markedAtStart }) {
  switch (outcome) {
    case 'joined':
      return { next: afterTeam({ marked: markedAtStart }), note: null, keepCode: false };
    case 'in-team':
      return { next: 'title', note: null, keepCode: false };
    case 'full':
    case 'unknown':
      return { next: 'team', note: outcome, keepCode: false };
    case 'offline':
      return { next: 'team', note: null, keepCode: true };
    default:
      throw new Error(`Unknown join outcome: ${outcome}`);
  }
}

// Step 3's list (P14): teams with room first, the fullest first, then by display name and id.
export function orderTeams(rows) {
  const name = (row) => row.nickname || row.name || '';
  return [...rows].sort(
    (a, b) =>
      Number(Boolean(a.full)) - Number(Boolean(b.full)) ||
      (b.members ?? 0) - (a.members ?? 0) ||
      name(a).localeCompare(name(b)) ||
      String(a.id).localeCompare(String(b.id)),
  );
}
