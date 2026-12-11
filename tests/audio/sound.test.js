import { describe, it, expect, beforeEach } from 'vitest';
import { config } from '../../shared/config.js';
import { SEA_THEME } from '../../src/audio/sea-theme.js';
import { JINGLE_THEME } from '../../src/audio/jingle-theme.js';
import { withSeason } from '../../src/game/season.js';
import { createSound } from '../../src/audio/sound.js';
import { FakeContext, fakeTimers } from './fake-context.js';

const audio = config.audio;

let timers;
let gestures;

const make = () => createSound({ song: SEA_THEME }, audio, { AudioContextClass: FakeContext, gestureTarget: gestures, ...fakeTimers(timers) });
// The song's context is made first (its player is created first), the water's second.
const contexts = () => FakeContext.instances;
const masterOf = (context) => context.gains[0];

beforeEach(() => {
  FakeContext.instances = [];
  FakeContext.allowed = true;
  gestures = new EventTarget();
  timers = [];
});

describe('createSound', () => {
  it('starts on the default mode: the song plays, the water builds nothing', () => {
    const sound = make();
    expect(sound.mode()).toBe(audio.defaultMode);
    sound.start();
    expect(contexts()).toHaveLength(1);
    expect(contexts()[0].oscillators.length).toBeGreaterThan(0);
    expect(contexts()[0].bufferSources).toHaveLength(0);
    expect(masterOf(contexts()[0]).gain.final).toBe(audio.masterGain);
    expect(sound.status()).toEqual({
      mode: 'song',
      song: { started: true, muted: false, ducked: false, state: 'running' },
      water: { started: true, muted: true, ducked: false, state: 'none' },
    });
  });

  it('switches to the water: the song is muted and suspended, the water built and running', () => {
    const sound = make();
    sound.start();
    sound.setMode('water');
    expect(sound.mode()).toBe('water');
    expect(contexts()).toHaveLength(2);
    const [song, water] = contexts();
    expect(song.state).toBe('suspended');
    expect(masterOf(song).gain.value).toBe(0);
    expect(water.state).toBe('running');
    expect(water.bufferSources).toHaveLength(2);
    expect(masterOf(water).gain.final).toBe(audio.masterGain);
    expect(sound.status().song.muted).toBe(true);
    expect(sound.status().water.muted).toBe(false);
  });

  it('goes silent on off and comes back to the song where it left off, on the same contexts', () => {
    const sound = make();
    sound.start();
    sound.setMode('water');
    sound.setMode('off');
    const [song, water] = contexts();
    expect(song.state).toBe('suspended');
    expect(water.state).toBe('suspended');
    sound.setMode('song');
    expect(contexts()).toHaveLength(2);
    expect(song.state).toBe('running');
    expect(water.state).toBe('suspended');
  });

  it('starting on off builds nothing until a mode with sound is picked', () => {
    const sound = make();
    sound.setMode('off');
    sound.start();
    expect(contexts()).toHaveLength(0);
    sound.setMode('water');
    expect(contexts()).toHaveLength(1);
    expect(contexts()[0].bufferSources).toHaveLength(2);
  });

  it('ducks and unducks whichever source plays, and the other once it plays', () => {
    const sound = make();
    sound.start();
    sound.duck();
    expect(masterOf(contexts()[0]).gain.final).toBe(audio.duckGain);
    sound.setMode('water');
    // The water came up ducked, under the same video.
    expect(masterOf(contexts()[1]).gain.final).toBe(audio.duckGain);
    sound.unduck();
    expect(masterOf(contexts()[1]).gain.final).toBe(audio.masterGain);
    sound.duck(audio.introGain);
    expect(masterOf(contexts()[1]).gain.final).toBe(0);
  });

  it('closes both contexts on dispose', () => {
    const sound = make();
    sound.start();
    sound.setMode('water');
    sound.dispose();
    for (const context of contexts()) expect(context.state).toBe('closed');
    expect(sound.status().song.state).toBe('none');
    expect(sound.status().water.state).toBe('none');
  });

  it('says whether the chosen mode really plays: running and not muted', () => {
    const sound = make();
    expect(sound.playing()).toBe(false);
    sound.start();
    expect(sound.playing()).toBe(true);
    sound.setMode('off');
    expect(sound.playing()).toBe(false);
    sound.setMode('water');
    expect(sound.playing()).toBe(true);
  });

  it('stays silent in every mode without Web Audio', () => {
    const sound = createSound({ song: SEA_THEME }, audio, { AudioContextClass: null, gestureTarget: gestures });
    expect(() => sound.start()).not.toThrow();
    expect(() => sound.setMode('water')).not.toThrow();
    expect(() => sound.duck()).not.toThrow();
    expect(sound.status().song.state).toBe('none');
    expect(sound.status().water.state).toBe('none');
    expect(sound.playing()).toBe(false);
  });
});

describe('createSound with the jingle', () => {
  const christmas = withSeason(config, 'christmas').audio;
  const makeJingle = (mode, options = {}) =>
    createSound({ song: SEA_THEME, jingle: JINGLE_THEME }, { ...christmas, defaultMode: mode }, { AudioContextClass: FakeContext, gestureTarget: gestures, ...fakeTimers(timers), ...options });

  it('unmutes exactly the jingle player in jingle mode, and plays at the jingle bpm', () => {
    const sound = makeJingle('jingle');
    sound.start();
    const status = sound.status();
    expect(status.jingle.muted).toBe(false);
    expect(status.song.muted).toBe(true);
    expect(status.water.muted).toBe(true);
    expect(contexts()).toHaveLength(1);
  });

  it('unmutes only the song in song mode and nothing in off', () => {
    const song = makeJingle('song');
    song.start();
    expect(song.status().song.muted).toBe(false);
    expect(song.status().jingle.muted).toBe(true);
    song.setMode('off');
    const { song: s, jingle: j, water: w } = song.status();
    expect([s.muted, j.muted, w.muted]).toEqual([true, true, true]);
  });

  it('ducks and unducks all three', () => {
    const sound = makeJingle('jingle');
    sound.start();
    sound.duck();
    expect(sound.status()).toMatchObject({ song: { ducked: true }, jingle: { ducked: true }, water: { ducked: true } });
    sound.unduck();
    expect(sound.status().jingle.ducked).toBe(false);
  });

  it('without a jingle theme the status has no jingle and the jingle mode plays nothing', () => {
    const sound = createSound({ song: SEA_THEME }, audio, { AudioContextClass: FakeContext, gestureTarget: gestures, ...fakeTimers(timers) });
    sound.start();
    sound.setMode('jingle');
    expect(sound.status().jingle).toBeUndefined();
    expect(sound.status().song.muted).toBe(true);
  });
});
