// What the Bridge console shows for an account (Plan 4f spec 4.2). Pure: no DOM, no copy.
// account: { mode: 'in' | 'out' | 'offline', me } as game.js keeps it (me: the `me` answer; for
// 'out' only its settings and news; for 'offline' the copy from the last visit, or null).
// Returns { state, status, player, team, detail }:
//   state: 'ranked', 'unranked', 'no-team', 'standby', 'offline' or 'guest';
//   status: the header word's key, 'online', 'standby', 'offline' or 'guest';
//   player: { name } or null for a guest; team: the team as `me` carries it (rank, average,
//   behind), or null;
//   detail: the third line as data. { kind: 'ranked', average, gap, next } (next null for the top
//   team), { kind: 'unranked', needed }, { kind: 'no-team' }, { kind: 'before' | 'after', date },
//   { kind: 'offline' }, or null for a guest.
// Offline wins over the window (the cached settings may be stale); the window wins over the team
// (the tank is shut whatever the team's rank); an admin outside the window is standby like
// everyone (the menu, not the console, decides that Start stays live for them).
import { windowState } from '../../shared/game-window.js';

export function bridgeView({ mode, me }, now = new Date()) {
  const player = mode === 'out' ? null : me?.player ?? null;
  if (!player) return { state: 'guest', status: 'guest', player: null, team: null, detail: null };
  const team = me.team ?? null;
  const base = { player: { name: player.name }, team };
  if (mode === 'offline') return { ...base, state: 'offline', status: 'offline', detail: { kind: 'offline' } };
  const window = me.settings ? windowState(me.settings, now) : 'open';
  if (window !== 'open') {
    const date = window === 'before' ? me.settings.opensAt : me.settings.closesAt;
    return { ...base, state: 'standby', status: 'standby', detail: { kind: window, date } };
  }
  if (!team) return { ...base, state: 'no-team', status: 'online', detail: { kind: 'no-team' } };
  if (team.rank === null || team.rank === undefined) {
    return { ...base, state: 'unranked', status: 'online', detail: { kind: 'unranked', needed: team.behind?.finishersNeeded ?? 0 } };
  }
  return { ...base, state: 'ranked', status: 'online', detail: { kind: 'ranked', average: team.average, gap: team.behind?.points ?? 0, next: team.behind?.team ?? null } };
}
