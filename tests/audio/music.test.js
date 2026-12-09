import { describe, it, expect, beforeEach } from 'vitest';
import { config } from '../../shared/config.js';
import { SEA_THEME, loopBeats } from '../../src/audio/sea-theme.js';
import { createMusic } from '../../src/audio/music.js';
import { FakeContext as SharedContext } from './fake-context.js';
import { JINGLE_THEME } from '../../src/audio/jingle-theme.js';

const audio = config.audio;
const beatSec = 60 / audio.bpm;
const loopSec = loopBeats(SEA_THEME) * beatSec;

// An AudioParam that records its automation; `final` is the value it ends on. `.value` only ever
// changes through a direct assignment, never through setValueAtTime or a ramp: a real AudioParam
// scheduled right before its context is immediately suspended never gets rendered by the audio
// thread, so `.value` stays at whatever it last was, even though the automation call is recorded
// and `final` (the call's own stated target) moves on.
class FakeParam {
  constructor(value) {
    this._value = value;
    this.final = value;
    this.calls = [];
  }
  get value() {
    return this._value;
  }
  set value(next) {
    this._value = next;
    this.final = next;
  }
  setValueAtTime(value, time) {
    this.calls.push(['set', value, time]);
    this.final = value;
  }
  linearRampToValueAtTime(value, time) {
    this.calls.push(['ramp', value, time]);
    this.final = value;
  }
  cancelScheduledValues(time) {
    this.calls.push(['cancel', time]);
  }
}

// An AudioContext with a hand-driven clock. Like a browser before the page's first key press or
// click, resume() leaves it suspended until `allowed` is set.
class FakeContext {
  static instances = [];
  static allowed = true;
  constructor() {
    this.state = 'suspended';
    this.currentTime = 0;
    this.destination = { name: 'speakers' };
    this.gains = [];
    this.oscillators = [];
    this.resumes = 0;
    FakeContext.instances.push(this);
  }
  createGain() {
    const node = { gain: new FakeParam(1), connect(target) { node.target = target; }, disconnect() {} };
    this.gains.push(node);
    return node;
  }
  createOscillator() {
    const node = {
      type: 'sine',
      frequency: new FakeParam(440),
      connect() {},
      disconnect() {},
      start(time) { node.startAt = time; },
      stop(time) { node.stopAt = time; },
    };
    this.oscillators.push(node);
    return node;
  }
  resume() {
    this.resumes += 1;
    if (FakeContext.allowed) this.state = 'running';
    return Promise.resolve();
  }
  suspend() {
    this.state = 'suspended';
    return Promise.resolve();
  }
  close() {
    this.state = 'closed';
    return Promise.resolve();
  }
}

let gestures;
let timers;

function make() {
  return createMusic(SEA_THEME, audio, {
    AudioContextClass: FakeContext,
    gestureTarget: gestures,
    setTimer: (fn, ms) => {
      timers.push({ fn, ms });
      return timers.length;
    },
    clearTimer: (id) => {
      if (id) timers[id - 1].cleared = true;
    },
  });
}

const context = () => (SharedContext.instances.at(-1) ?? FakeContext.instances.at(-1));
const master = () => context().gains[0];
// Moves the audio clock to `time` in lookahead steps, running the timer each step.
function advance(time) {
  while (context().currentTime < time) {
    context().currentTime = Math.min(time, context().currentTime + audio.lookaheadMs / 1000);
    for (const timer of timers) if (!timer.cleared) timer.fn();
  }
}
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  FakeContext.instances = [];
  SharedContext.instances = [];
  FakeContext.allowed = true;
  gestures = new EventTarget();
  timers = [];
});

describe('createMusic', () => {
  it('creates nothing before start, and one context however often start is called', () => {
    const music = make();
    expect(FakeContext.instances).toHaveLength(0);
    music.start();
    music.start();
    expect(FakeContext.instances).toHaveLength(1);
    expect(master().target).toBe(context().destination);
    expect(timers).toEqual([{ fn: expect.any(Function), ms: audio.lookaheadMs }]);
  });

  it('fades the master gain in to masterGain over fadeSec', () => {
    make().start();
    expect(master().gain.calls.at(-1)).toEqual(['ramp', audio.masterGain, audio.fadeSec]);
    expect(context().state).toBe('running');
  });

  it('schedules only the notes that start within scheduleAheadSec, in time and in their voices', () => {
    make().start();
    const first = context().oscillators.map((node) => node.startAt);
    expect(first.length).toBeGreaterThan(0);
    for (const time of first) expect(time).toBeLessThan(audio.scheduleAheadSec);
    advance(4);
    const starts = context().oscillators.map((node) => node.startAt);
    for (const time of starts) expect(time).toBeLessThan(4 + audio.scheduleAheadSec);
    expect(starts.at(-1)).toBeGreaterThan(4 - beatSec);
    expect(new Set(context().oscillators.map((node) => node.type))).toEqual(new Set(['square', 'triangle', 'sine']));
    for (const node of context().oscillators) expect(node.stopAt).toBeGreaterThan(node.startAt);
  });

  it('loops: the first note comes again one loop later', () => {
    make().start();
    const firstStart = context().oscillators[0].startAt;
    advance(loopSec + 0.5);
    const again = context().oscillators.filter((node) => Math.abs(node.startAt - (firstStart + loopSec)) < 1e-6);
    expect(again.length).toBeGreaterThan(0);
  });

  it('skips notes whose start has passed instead of playing them late', () => {
    make().start();
    const before = context().oscillators.length;
    context().currentTime = 5;
    timers[0].fn();
    const late = context().oscillators.slice(before).filter((node) => node.startAt < 5);
    expect(late).toEqual([]);
  });

  it('waits for the first key press or click when the browser refuses to start the sound', async () => {
    FakeContext.allowed = false;
    make().start();
    await flush();
    expect(context().state).toBe('suspended');
    FakeContext.allowed = true;
    gestures.dispatchEvent(new Event('keydown'));
    await flush();
    expect(context().state).toBe('running');
    // A further gesture never spins up a second context. It may or may not call resume()
    // again (resume() is now always asked for, since it is idempotent); either way the
    // context stays the single, running one.
    gestures.dispatchEvent(new Event('pointerdown'));
    expect(FakeContext.instances).toHaveLength(1);
    expect(context().state).toBe('running');
  });

  it('starts silent when muted, and plays once unmuted', () => {
    const music = make();
    music.setMuted(true);
    music.start();
    expect(FakeContext.instances).toHaveLength(0);
    music.setMuted(false);
    expect(context().state).toBe('running');
    expect(master().gain.final).toBe(audio.masterGain);
  });

  it('mutes the gain for real, stops the scheduler, and fades back in from silence on unmute', () => {
    const music = make();
    music.start();
    // A real AudioParam settles at its automation target once the audio thread renders past it;
    // simulate the fade-in having long finished by the time the player reaches for mute, the way
    // it would after the music has actually been playing for a while.
    master().gain.value = audio.masterGain;
    music.setMuted(true);
    expect(master().gain.value).toBe(0);
    expect(master().gain.final).toBe(0);
    expect(context().state).toBe('suspended');
    expect(music.status()).toEqual({ started: true, muted: true, ducked: false, state: 'suspended' });
    music.setMuted(false);
    expect(context().state).toBe('running');
    // The unmute ramp anchors on the real (now zeroed) value, not a stale pre-mute level.
    expect(master().gain.calls.at(-2)).toEqual(['set', 0, 0]);
    expect(master().gain.calls.at(-1)).toEqual(['ramp', audio.masterGain, audio.fadeSec]);
    // The first lookahead timer was cleared while muted; a fresh one took over on unmute.
    expect(timers.map((entry) => Boolean(entry.cleared))).toEqual([true, false]);
  });

  it('ducks to duckGain while a video plays and comes back after, staying at 0 while muted', () => {
    const music = make();
    music.start();
    music.duck();
    expect(master().gain.final).toBe(audio.duckGain);
    music.unduck();
    expect(master().gain.final).toBe(audio.masterGain);
    music.setMuted(true);
    music.duck();
    expect(master().gain.final).toBe(0);
    music.setMuted(false);
    expect(master().gain.final).toBe(audio.duckGain);
  });

  it('ducks to another level when asked (the intro: silence), and comes back to masterGain', () => {
    const music = make();
    music.start();
    music.duck(audio.introGain);
    expect(master().gain.final).toBe(0);
    music.unduck();
    expect(master().gain.final).toBe(audio.masterGain);
  });

  it('closes the context and stops the timer on dispose', () => {
    const music = make();
    music.start();
    const used = context();
    music.dispose();
    expect(used.state).toBe('closed');
    expect(timers[0].cleared).toBe(true);
    expect(music.status().state).toBe('none');
  });

  it('starts fresh after dispose: a new context and a new timer so scheduling resumes', () => {
    const music = make();
    music.start();
    music.dispose();
    music.start();
    expect(FakeContext.instances).toHaveLength(2);
    expect(context().state).toBe('running');
    expect(timers.filter((entry) => !entry.cleared)).toHaveLength(1);
    expect(context().oscillators.length).toBeGreaterThan(0);
  });

  it('stays silent without Web Audio', () => {
    const music = createMusic(SEA_THEME, audio, { AudioContextClass: null, gestureTarget: gestures });
    expect(() => music.start()).not.toThrow();
    expect(music.status().state).toBe('none');
  });

  it('stays silent when the AudioContext constructor throws, instead of rejecting start', () => {
    class ThrowingContext {
      constructor() {
        throw new Error('no audio hardware');
      }
    }
    const music = createMusic(SEA_THEME, audio, {
      AudioContextClass: ThrowingContext,
      gestureTarget: gestures,
      setTimer: (fn, ms) => {
        timers.push({ fn, ms });
        return timers.length;
      },
      clearTimer: (id) => {
        if (id) timers[id - 1].cleared = true;
      },
    });
    expect(() => music.start()).not.toThrow();
    expect(timers).toHaveLength(0);
    expect(() => music.setMuted(true)).not.toThrow();
    expect(() => music.duck()).not.toThrow();
    expect(music.status().state).toBe('none');
  });

  it('resumes on unmute even when the context state still reads running (a browser that updates it late)', () => {
    class StaleFakeContext extends FakeContext {
      // Simulates a browser whose `state` property has not yet flipped to 'suspended' by the
      // time the next wake() reads it, unlike FakeContext's own suspend() which updates it
      // synchronously.
      suspend() {
        return Promise.resolve();
      }
    }
    const music = createMusic(SEA_THEME, audio, {
      AudioContextClass: StaleFakeContext,
      gestureTarget: gestures,
      setTimer: (fn, ms) => {
        timers.push({ fn, ms });
        return timers.length;
      },
      clearTimer: (id) => {
        if (id) timers[id - 1].cleared = true;
      },
    });
    music.start();
    const resumesBefore = context().resumes;
    music.setMuted(true);
    expect(context().state).toBe('running');
    music.setMuted(false);
    expect(context().resumes).toBeGreaterThan(resumesBefore);
  });

  it('wants no music after dispose, so a later unmute creates no context', () => {
    const music = make();
    music.start();
    music.dispose();
    music.setMuted(false);
    expect(FakeContext.instances).toHaveLength(1);
  });
});

describe('the noise voice and the theme tempo', () => {
  it('plays a bell as a looped noise buffer through a highpass, sharing one buffer', () => {
    const music = createMusic(
      JINGLE_THEME,
      audio,
      { AudioContextClass: SharedContext, gestureTarget: gestures, setTimer: (fn, ms) => (timers.push({ fn, ms }), timers.length), clearTimer: () => {} },
      120,
    );
    music.start();
    advance(2);
    const ctx = SharedContext.instances.at(-1);
    expect(ctx.bufferSources.length).toBeGreaterThan(2);
    expect(ctx.buffers).toHaveLength(1);
    expect(ctx.bufferSources.every((node) => node.loop && node.buffer === ctx.buffers[0])).toBe(true);
    expect(ctx.filters.length).toBe(ctx.bufferSources.length);
    expect(ctx.filters[0].type).toBe('highpass');
    expect(ctx.filters[0].frequency.value).toBe(JINGLE_THEME.voices.bells.highpassHz);
    // At 120 bpm a bell lands every 0.25 s from the start delay.
    const starts = ctx.bufferSources.map((node) => node.startAt);
    expect(starts[1] - starts[0]).toBeCloseTo(0.25, 5);
  });

  it('keeps the sea theme on audio.bpm and builds no noise', () => {
    SharedContext.instances = [];
    createMusic(SEA_THEME, audio, { AudioContextClass: SharedContext, gestureTarget: gestures, setTimer: (fn, ms) => (timers.push({ fn, ms }), timers.length), clearTimer: () => {} }).start();
    advance(2);
    expect(SharedContext.instances.at(-1).bufferSources).toHaveLength(0);
  });
});
