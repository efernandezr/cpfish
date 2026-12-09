// What the title screen shows for an account (Plan 4 spec 4.4, 4.5 and 4.9). Pure: no DOM. The
// Bridge console under the menu has its own view (bridgeView, src/game/bridge-state.js, Plan 4f).
// account: { mode: 'in' | 'out' | 'offline', me } as game.js keeps it (me: the `me` answer; for
// 'out' only its settings and news; for 'offline' the copy from the last visit, or null).
import { windowState } from '../../shared/game-window.js';

export function titleView({ mode, me }, now = new Date()) {
  const settings = mode === 'offline' ? null : me?.settings ?? null;
  const window = settings ? windowState(settings, now) : 'open';
  const admin = mode === 'in' && me?.player?.role === 'admin';
  return {
    // 'open', 'before' or 'after'; offline counts as open (Start plays a practice dive).
    window,
    // The day the window opens or closed, for the status line and Start's tag.
    windowDate: window === 'before' ? settings.opensAt : window === 'after' ? settings.closesAt : null,
    // Start greyed outside the window, except for admins (they dive at any time).
    startEnabled: window === 'open' || admin,
    // The line over the menu: 'offline', 'before', 'after', or null.
    status: mode === 'offline' ? 'offline' : window === 'open' ? null : window,
    // The board panel's footer: the player's rank ('rank'), "Log in to see your rank." ('log-in'),
    // or nothing while offline.
    you: mode === 'in' ? 'rank' : mode === 'out' ? 'log-in' : null,
    teamId: mode === 'in' ? me?.team?.id ?? null : null,
  };
}
