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
