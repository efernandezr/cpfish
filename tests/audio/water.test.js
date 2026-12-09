import { describe, it, expect, beforeEach } from 'vitest';
import { config } from '../../shared/config.js';
import { createWater } from '../../src/audio/water.js';
import { FakeContext, fakeTimers } from './fake-context.js';

const audio = config.audio;
const water = audio.water;

let timers;
let gestures;
let rolls;

// A random that returns the queued rolls, then 0.5 forever.
const random = () => (rolls.length ? rolls.shift() : 0.5);

const make = () => createWater(audio, { AudioContextClass: FakeContext, gestureTarget: gestures, random, ...fakeTimers(timers) });
const context = () => FakeContext.instances.at(-1);
const master = () => context().gains[0];
const bubbleTimer = () => timers.find((entry) => entry.ms === water.bubbleEveryMs && !entry.cleared);

beforeEach(() => {
  FakeContext.instances = [];
  FakeContext.allowed = true;
  gestures = new EventTarget();
  timers = [];
  rolls = [];
});

describe('createWater', () => {
  it('creates nothing before start, then one context with the master gain on the speakers', () => {
    const player = make();
    expect(FakeContext.instances).toHaveLength(0);
    player.start();
    player.start();
    expect(FakeContext.instances).toHaveLength(1);
    expect(master().target).toBe(context().destination);
    expect(master().gain.calls.at(-1)).toEqual(['ramp', audio.masterGain, audio.fadeSec]);
    expect(context().state).toBe('running');
  });

  it('builds the rumble: looped brown noise through a lowpass at the cutoff into its gain, into the master', () => {
    make().start();
    const [rumble, spray] = context().bufferSources;
    expect(rumble.loop).toBe(true);
    expect(rumble.buffer.length).toBe(context().sampleRate * water.noiseSec);
    // Brown noise is integrated white noise: its samples are correlated, so neighbours differ far
    // less than white noise's do.
    const brown = rumble.buffer.data;
    const white = spray.buffer.data;
    const step = (data) => {
      let sum = 0;
      for (let i = 1; i < 2000; i += 1) sum += Math.abs(data[i] - data[i - 1]);
      return sum / 1999;
    };
    expect(step(brown)).toBeLessThan(step(white) / 4);
    const low = rumble.targets[0];
    expect(low.type).toBe('lowpass');
    expect(low.frequency.value).toBe(water.cutoffHz);
    expect(low.Q.value).toBe(water.cutoffQ);
    const rumbleGain = low.targets[0];
    expect(rumbleGain.gain.value).toBe(water.rumbleGain);
    expect(rumbleGain.targets[0]).toBe(master());
  });

  it('builds the spray: looped white noise through a bandpass into its gain, into the master', () => {
    make().start();
    const spray = context().bufferSources[1];
    expect(spray.loop).toBe(true);
    const band = spray.targets[0];
    expect(band.type).toBe('bandpass');
    expect(band.frequency.value).toBe(water.sprayHz);
    expect(band.Q.value).toBe(water.sprayQ);
    const sprayGain = band.targets[0];
    expect(sprayGain.gain.value).toBe(water.sprayGain);
    expect(sprayGain.targets[0]).toBe(master());
  });

  it('swings the cutoff and the rumble with one slow LFO and the spray with a second, all started', () => {
    make().start();
    const [swell, breath] = context().oscillators;
    expect(swell.frequency.value).toBe(water.swellHz);
    expect(breath.frequency.value).toBeCloseTo(water.swellHz * water.sprayRate);
    const low = context().filters[0];
    const rumbleGain = low.targets[0];
    const sprayGain = context().filters[1].targets[0];
    const [toCutoff, toRumble] = swell.targets;
    expect(toCutoff.gain.value).toBe(water.swingHz);
    expect(toCutoff.targets[0]).toBe(low.frequency);
    expect(toRumble.gain.value).toBeCloseTo(water.rumbleGain * water.rumbleSwing);
    expect(toRumble.targets[0]).toBe(rumbleGain.gain);
    const toSpray = breath.targets[0];
    expect(toSpray.gain.value).toBeCloseTo(water.sprayGain * water.spraySwing);
    expect(toSpray.targets[0]).toBe(sprayGain.gain);
    for (const node of [...context().bufferSources, swell, breath]) expect(node.startAt).toBe(0);
  });

  it('pops a bubble on the timer when the roll is under the chance: a sine sliding up, through its envelope into the master', () => {
    make().start();
    const before = context().oscillators.length;
    context().currentTime = 3;
    // The chance roll passes, then the pitch, the length and the peak rolls sit mid-range.
    rolls = [0.1, 0.5, 0.5, 0.5];
    bubbleTimer().fn();
    const bubble = context().oscillators[before];
    expect(bubble.type).toBe('sine');
    const hz = (water.bubbleHzMin + water.bubbleHzMax) / 2;
    const length = (water.bubbleSecMin + water.bubbleSecMax) / 2;
    const peak = (water.bubbleGainMin + water.bubbleGainMax) / 2;
    expect(bubble.frequency.calls).toEqual([
      ['set', hz, 3],
      ['exp', hz * water.bubbleGlide, 3 + length],
    ]);
    const envelope = bubble.targets[0];
    expect(envelope.gain.calls).toEqual([
      ['set', 0, 3],
      ['ramp', peak, 3 + water.bubbleAttackSec],
      ['exp', 0.0001, 3 + length],
    ]);
    expect(envelope.targets[0]).toBe(master());
    expect(bubble.startAt).toBe(3);
    expect(bubble.stopAt).toBeCloseTo(3 + length + 0.01);
  });

  it('pops nothing when the roll is over the chance', () => {
    make().start();
    const before = context().oscillators.length;
    rolls = [water.bubbleChance + 0.01];
    bubbleTimer().fn();
    expect(context().oscillators).toHaveLength(before);
  });

  it('pops no bubbles while the browser still holds sound, even when the chance would pass', async () => {
    FakeContext.allowed = false;
    const player = make();
    player.start();
    await Promise.resolve();
    expect(context().state).toBe('suspended');
    const before = context().oscillators.length;
    rolls = [0.01, 0.5, 0.5, 0.5, 0.01, 0.5, 0.5, 0.5, 0.01, 0.5, 0.5, 0.5];
    bubbleTimer().fn();
    bubbleTimer().fn();
    bubbleTimer().fn();
    // Only the two LFOs (swell, breath) exist; no bubble oscillator was added.
    expect(context().oscillators).toHaveLength(before);
  });

  it('mutes for real, stops the bubbles, suspends, and comes back on unmute with the bubbles again', () => {
    const player = make();
    player.start();
    const first = bubbleTimer();
    master().gain.value = audio.masterGain;
    player.setMuted(true);
    expect(master().gain.value).toBe(0);
    expect(first.cleared).toBe(true);
    expect(context().state).toBe('suspended');
    expect(player.status()).toEqual({ started: true, muted: true, ducked: false, state: 'suspended' });
    player.setMuted(false);
    expect(context().state).toBe('running');
    expect(master().gain.calls.at(-1)).toEqual(['ramp', audio.masterGain, audio.fadeSec]);
    expect(bubbleTimer()).toBeDefined();
    expect(bubbleTimer()).not.toBe(first);
  });

  it('starts silent when muted and builds nothing until unmuted', () => {
    const player = make();
    player.setMuted(true);
    player.start();
    expect(FakeContext.instances).toHaveLength(0);
    player.setMuted(false);
    expect(FakeContext.instances).toHaveLength(1);
    expect(master().gain.final).toBe(audio.masterGain);
  });

  it('ducks to duckGain and to any level asked, and comes back', () => {
    const player = make();
    player.start();
    player.duck();
    expect(master().gain.final).toBe(audio.duckGain);
    player.duck(audio.introGain);
    expect(master().gain.final).toBe(0);
    player.unduck();
    expect(master().gain.final).toBe(audio.masterGain);
  });

  it('waits for the first key press or click when the browser refuses to start the sound', async () => {
    FakeContext.allowed = false;
    make().start();
    await Promise.resolve();
    expect(context().state).toBe('suspended');
    FakeContext.allowed = true;
    gestures.dispatchEvent(new Event('pointerdown'));
    await Promise.resolve();
    expect(context().state).toBe('running');
    expect(FakeContext.instances).toHaveLength(1);
  });

  it('stops the layers, clears the timer and closes the context on dispose', () => {
    const player = make();
    player.start();
    const used = context();
    player.dispose();
    expect(used.state).toBe('closed');
    for (const node of [...used.bufferSources, used.oscillators[0], used.oscillators[1]]) expect(node.stopAt).toBe(0);
    expect(timers.every((entry) => entry.cleared)).toBe(true);
    expect(player.status().state).toBe('none');
  });

  it('stays silent without Web Audio', () => {
    const player = createWater(audio, { AudioContextClass: null, gestureTarget: gestures });
    expect(() => player.start()).not.toThrow();
    expect(player.status().state).toBe('none');
  });
});
