import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { createNotes, stepNotes, alertTriggers } from '../../src/game/notes.js';

const notes = config.notes;
const timed = [
  { id: 't1', category: 'tip', text: 'one' },
  { id: 't2', category: 'fact', text: 'two' },
];
const alerts = [
  { id: 'a-swarm', category: 'alert', trigger: 'swarm', text: 'swarm' },
  { id: 'a-eggs', category: 'alert', trigger: 'eggs', text: 'eggs' },
];

// Steps the schedule for `seconds` in frames of `dt`, with the radio closing each note at once.
// Returns the final state and every note shown, with the time it showed.
function run(state, seconds, { playing = true, triggered = () => [], dt = 0.25, start = 0 } = {}) {
  const shown = [];
  let next = state;
  const frames = Math.round(seconds / dt);
  for (let i = 1; i <= frames; i += 1) {
    const time = start + i * dt;
    const step = stepNotes(next, dt, { playing, open: false, timed, alerts, triggered: triggered(time), notes });
    next = step.state;
    if (step.show) shown.push({ id: step.show.id, at: Number(time.toFixed(2)) });
  }
  return { state: next, shown };
}

describe('stepNotes', () => {
  it('shows the first timed note firstDelaySec after the run starts, then one every intervalSec, in list order', () => {
    const { shown } = run(createNotes(), notes.firstDelaySec + notes.intervalSec + 1);
    expect(shown).toEqual([
      { id: 't1', at: notes.firstDelaySec },
      { id: 't2', at: notes.firstDelaySec + notes.intervalSec },
    ]);
  });

  it('shows each timed note once per run, then stays quiet', () => {
    const { shown } = run(createNotes(), notes.firstDelaySec + notes.intervalSec * 5);
    expect(shown.map((note) => note.id)).toEqual(['t1', 't2']);
  });

  it('starts over with a new run', () => {
    const first = run(createNotes(), notes.firstDelaySec + notes.intervalSec * 3);
    expect(first.shown).toHaveLength(2);
    expect(run(createNotes(), notes.firstDelaySec + 0.05).shown.map((note) => note.id)).toEqual(['t1']);
  });

  it('shows an alert the first time its trigger holds, once per run', () => {
    const near = (time) => (time >= 3 && time < 5) || time >= 30 ? ['swarm'] : [];
    const { shown } = run(createNotes(), 40, { triggered: near });
    expect(shown.filter((note) => note.id === 'a-swarm')).toEqual([{ id: 'a-swarm', at: 3 }]);
  });

  it('puts an alert ahead of a timed note that is due, and keeps minGapSec between the two', () => {
    const due = notes.firstDelaySec;
    const { shown } = run(createNotes(), due + notes.minGapSec + 1, { triggered: (time) => (time >= due ? ['eggs'] : []) });
    expect(shown).toEqual([
      { id: 'a-eggs', at: due },
      { id: 't1', at: due + notes.minGapSec },
    ]);
  });

  it('counts the gap from when the last note left the screen, and shows nothing while one is open', () => {
    let state = run(createNotes(), notes.firstDelaySec).state;
    for (let i = 0; i < 100; i += 1) {
      const step = stepNotes(state, 0.1, { playing: true, open: true, timed, alerts, triggered: ['swarm'], notes });
      expect(step.show).toBeNull();
      state = step.state;
    }
    const early = run(state, notes.minGapSec - 0.2, { triggered: () => ['swarm'] });
    expect(early.shown).toEqual([]);
    const later = run(early.state, 0.3, { triggered: () => ['swarm'] });
    expect(later.shown.map((note) => note.id)).toEqual(['a-swarm']);
  });

  it('neither counts nor shows while the player is not driving (a video or a card is open)', () => {
    const paused = run(createNotes(), 60, { playing: false, triggered: () => ['swarm', 'eggs'] });
    expect(paused.shown).toEqual([]);
    expect(paused.state.sincePlay).toBe(0);
    const resumed = run(paused.state, notes.firstDelaySec - 0.5);
    expect(resumed.shown).toEqual([]);
  });

  it('does not change the state it is given', () => {
    const state = createNotes();
    stepNotes(state, 20, { playing: true, open: false, timed, alerts, triggered: ['swarm'], notes });
    expect(state).toEqual(createNotes());
  });
});

describe('alertTriggers', () => {
  const center = { x: 10, y: 2, z: 10 };
  const swarms = [{ center, found: false }];
  const reach = config.pests.alertRadius + notes.swarmAlertExtra;

  it('reports the swarm alert within the swarm reach of an unfound piece, not beyond it or once found', () => {
    expect(alertTriggers({ x: 10 + reach - 0.1, y: 2, z: 10 }, swarms, [], config)).toEqual(['swarm']);
    expect(alertTriggers({ x: 10 + reach + 0.1, y: 2, z: 10 }, swarms, [], config)).toEqual([]);
    expect(alertTriggers(center, [{ center, found: true }], [], config)).toEqual([]);
  });

  it('reports the eggs alert within eggZoneRadius of an egg', () => {
    const egg = { x: -5, y: 3, z: 0 };
    expect(alertTriggers({ x: -5, y: 3, z: notes.eggZoneRadius - 0.1 }, [], [egg], config)).toEqual(['eggs']);
    expect(alertTriggers({ x: -5, y: 3, z: notes.eggZoneRadius + 0.1 }, [], [egg], config)).toEqual([]);
  });

  it('reports both when both hold', () => {
    expect(alertTriggers(center, swarms, [center], config)).toEqual(['swarm', 'eggs']);
  });

  it('reports the jellyfish alert within jellyRadius of a jellyfish (Plan 4b)', () => {
    const jelly = { x: -46, y: 18, z: -46 };
    expect(alertTriggers({ x: -46, y: 18, z: -46 + notes.jellyRadius - 0.1 }, [], [], config, [jelly])).toEqual(['jellyfish']);
    expect(alertTriggers({ x: -46, y: 18, z: -46 + notes.jellyRadius + 0.1 }, [], [], config, [jelly])).toEqual([]);
    expect(alertTriggers(center, swarms, [], config)).toEqual(['swarm']);
  });
});
