// Crew radio dive notes (Plan 2b): when the next note shows. Pure: no DOM, no timers. The game
// steps it every frame with the tank's seconds and hands what it returns to the radio.
//
// Timed notes (the tips and facts, the notes without a trigger) show in list order, the first
// notes.firstDelaySec after the run starts, then one every notes.intervalSec, each once per run.
// Alerts (the notes with a trigger) show the first time their trigger holds, once per run, ahead
// of a timed note that is due. One note is on screen at a time, and at least notes.minGapSec of
// quiet separates two notes, counted from when the last one left the screen. Nothing counts and
// nothing shows while the player is not driving (the title, a card, a video).

export function createNotes() {
  return { shown: new Set(), firedAlerts: new Set(), sinceLast: Infinity, sincePlay: 0, nextTimedAt: null };
}

// context: playing (the flow accepts input), open (a note is on screen), timed and alerts (the
// two halves of DIVE_NOTES), triggered (alertTriggers' ids this frame), notes (config.notes).
// Returns { state, show }: show is the note to put on screen now, or null.
export function stepNotes(state, dt, { playing, open, timed, alerts, triggered, notes }) {
  if (!playing) return { state, show: null };
  const sincePlay = state.sincePlay + dt;
  const sinceLast = open ? 0 : state.sinceLast + dt;
  const next = { ...state, sincePlay, sinceLast };
  if (open || sinceLast < notes.minGapSec) return { state: next, show: null };

  const alert = alerts.find((note) => triggered.includes(note.trigger) && !state.firedAlerts.has(note.id));
  if (alert) {
    return { state: { ...next, sinceLast: 0, firedAlerts: new Set([...state.firedAlerts, alert.id]) }, show: alert };
  }

  const dueAt = state.nextTimedAt ?? notes.firstDelaySec;
  const note = sincePlay >= dueAt ? timed.find((candidate) => !state.shown.has(candidate.id)) : undefined;
  if (!note) return { state: next, show: null };
  return {
    state: { ...next, sinceLast: 0, nextTimedAt: sincePlay + notes.intervalSec, shown: new Set([...state.shown, note.id]) },
    show: note,
  };
}

function within(a, b, radius) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) <= radius;
}

// The alert ids whose condition holds for the sub this frame: 'swarm' within
// pests.alertRadius + notes.swarmAlertExtra of an unfound piece's swarm center (a little before
// the swarm turns to block), 'eggs' within notes.eggZoneRadius of a Golden Egg not yet found,
// 'jellyfish' within notes.jellyRadius of a jellyfish (Plan 4b). swarms: the pest state's swarms
// ({ center, found }); eggZones: the unfound eggs' positions; jellies: the jellyfish's positions now.
export function alertTriggers(subPosition, swarms, eggZones, { pests, notes }, jellies = []) {
  const ids = [];
  const swarmRadius = pests.alertRadius + notes.swarmAlertExtra;
  if (swarms.some((swarm) => !swarm.found && within(subPosition, swarm.center, swarmRadius))) ids.push('swarm');
  if (eggZones.some((egg) => within(subPosition, egg, notes.eggZoneRadius))) ids.push('eggs');
  if (jellies.some((jelly) => within(subPosition, jelly, notes.jellyRadius))) ids.push('jellyfish');
  return ids;
}
