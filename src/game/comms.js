// Which comms line the dive console shows now (Plan 4f spec 4.5). Pure, on the tank's seconds.
// state: { pending: the events received and not shown yet, newest first; seen: the key of every
// event ever received; showing: { event, until } while an event holds the line, else null }.
// An event: { type: 'started' | 'finished' | 'rank', name?, score?, rank?, at } as
// GET /api/team/comms answers it.
export function createComms() {
  return { pending: [], seen: [], showing: null };
}

// A new dive in the same session (Plan 4f): the events already received stay seen, so none shows
// twice; what was pending or showing belongs to the dive that ended.
export function newDive(state) {
  return { ...state, pending: [], showing: null };
}

const keyOf = (event) => `${event.type}:${event.name ?? ''}:${event.rank ?? ''}:${event.at}`;

// Takes an answer's `recent`. An event received before is ignored, so a repeated answer never
// shows it twice; new ones queue newest first.
export function receiveEvents(state, recent) {
  const fresh = recent.filter((event) => !state.seen.includes(keyOf(event)));
  if (fresh.length === 0) return state;
  const pending = [...state.pending, ...fresh].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  return { ...state, pending, seen: [...state.seen, ...fresh.map(keyOf)] };
}

// Advances the line: the event showing holds until its time is up, then the newest pending one
// takes the line for holdSec; with nothing pending the line is free (show null: the default line).
export function stepComms(state, time, holdSec) {
  if (state.showing && time < state.showing.until) return { state, show: state.showing.event };
  if (state.pending.length === 0) return { state: state.showing ? { ...state, showing: null } : state, show: null };
  const [event, ...pending] = state.pending;
  return { state: { ...state, pending, showing: { event, until: time + holdSec } }, show: event };
}

// The default line when no event holds it: what the dive is and where the team stands.
// dive: { guest, mode: 'starting' | 'online' | 'practice' }; team: the team with its standing
// (rank, behind), or null. A dive still starting reads as online: the server usually answers
// within a second, and the practice line would only flicker.
export function defaultComms({ guest, mode }, team) {
  if (guest) return { kind: 'guest' };
  if (mode === 'practice') return { kind: 'practice' };
  if (!team) return { kind: 'no-team' };
  if (team.rank === null || team.rank === undefined) return { kind: 'needs', team, count: team.behind?.finishersNeeded ?? 0 };
  if (!team.behind?.team) return { kind: 'top' };
  return { kind: 'gap', gap: team.behind.points, next: team.behind.team };
}
