import { describe, it, expect } from 'vitest';
import { createFlow, sendFlow, stepFlow, worldDt, acceptsInput, isAttract, showsHud, transitionTiming } from '../../src/game/flow.js';

const smoothstep = (t) => t * t * (3 - 2 * t);

describe('createFlow', () => {
  it('starts on the title with the tank running behind it', () => {
    expect(createFlow()).toEqual({ state: 'title', timeScale: 1, ease: null });
  });

  it('can start in another state, with that state time scale', () => {
    expect(createFlow('howto')).toEqual({ state: 'howto', timeScale: 1, ease: null });
    expect(createFlow('frozen')).toEqual({ state: 'frozen', timeScale: 0, ease: null });
  });

  it('rejects an unknown state', () => {
    expect(() => createFlow('lobby')).toThrow('Unknown flow state: lobby');
  });
});

describe('sendFlow', () => {
  it('follows a whole run: title, How to play, playing, frozen, playing, ended, title', () => {
    let flow = createFlow();
    const seen = [];
    for (const event of ['howto', 'play', 'freeze', 'resume', 'end', 'menu']) {
      flow = sendFlow(flow, event);
      seen.push(flow.state);
    }
    expect(seen).toEqual(['howto', 'playing', 'frozen', 'playing', 'ended', 'title']);
  });

  it('returns to the menu from How to play', () => {
    expect(sendFlow(createFlow('howto'), 'menu').state).toBe('title');
  });

  it('plays again from the end', () => {
    expect(sendFlow(createFlow('ended'), 'play').state).toBe('playing');
  });

  it('ends from frozen too (the last video)', () => {
    expect(sendFlow(createFlow('frozen'), 'end').state).toBe('ended');
  });

  it('opens the title from frozen too (Main menu from the Pause card)', () => {
    expect(sendFlow(createFlow('frozen'), 'menu')).toEqual({ state: 'title', timeScale: 1, ease: null });
  });

  it('returns the same flow for an event the state does not accept', () => {
    const title = createFlow('title');
    expect(sendFlow(title, 'freeze')).toBe(title);
    expect(sendFlow(title, 'play')).toBe(title);
    const playing = createFlow('playing');
    expect(sendFlow(playing, 'resume')).toBe(playing);
  });

  it('jumps the time scale when no ease is given', () => {
    expect(sendFlow(createFlow('playing'), 'freeze')).toEqual({ state: 'frozen', timeScale: 0, ease: null });
    expect(sendFlow(createFlow('frozen'), 'resume')).toEqual({ state: 'playing', timeScale: 1, ease: null });
  });

  it('does not start an ease when the time scale does not change', () => {
    expect(sendFlow(createFlow('howto'), 'play', 0.4)).toEqual({ state: 'playing', timeScale: 1, ease: null });
  });

  it('does not mutate the flow it is given', () => {
    const flow = createFlow('playing');
    sendFlow(flow, 'freeze', 0.4);
    expect(flow).toEqual({ state: 'playing', timeScale: 1, ease: null });
  });

  it('plays the intro between How to play and the dive: howto, intro, playing', () => {
    let flow = sendFlow(createFlow('howto'), 'intro');
    expect(flow).toEqual({ state: 'intro', timeScale: 1, ease: null });
    flow = sendFlow(flow, 'play');
    expect(flow.state).toBe('playing');
  });

  it('keeps the intro from going anywhere but the dive', () => {
    const flow = createFlow('intro');
    for (const event of ['menu', 'freeze', 'end', 'howto', 'intro']) expect(sendFlow(flow, event)).toBe(flow);
    const title = createFlow('title');
    expect(sendFlow(title, 'intro')).toBe(title);
  });
});

describe('stepFlow', () => {
  it('eases the time scale from 1 to 0 over the given seconds, along a smoothstep', () => {
    let flow = sendFlow(createFlow('playing'), 'freeze', 0.4);
    expect(flow.state).toBe('frozen');
    expect(flow.timeScale).toBe(1);
    flow = stepFlow(flow, 0.2);
    expect(flow.timeScale).toBeCloseTo(0.5);
    flow = stepFlow(flow, 0.1);
    expect(flow.timeScale).toBeCloseTo(1 - smoothstep(0.75));
    flow = stepFlow(flow, 0.1);
    expect(flow).toEqual({ state: 'frozen', timeScale: 0, ease: null });
  });

  it('slows gently at first', () => {
    const flow = stepFlow(sendFlow(createFlow('playing'), 'freeze', 0.4), 0.04);
    expect(flow.timeScale).toBeGreaterThan(0.95);
  });

  it('eases back up to 1 on resume', () => {
    let flow = sendFlow(createFlow('frozen'), 'resume', 0.4);
    expect(flow.timeScale).toBe(0);
    flow = stepFlow(flow, 0.2);
    expect(flow.timeScale).toBeCloseTo(0.5);
    flow = stepFlow(flow, 0.2);
    expect(flow).toEqual({ state: 'playing', timeScale: 1, ease: null });
  });

  it('lands exactly on the target after a long frame', () => {
    const flow = stepFlow(sendFlow(createFlow('playing'), 'freeze', 0.4), 5);
    expect(flow).toEqual({ state: 'frozen', timeScale: 0, ease: null });
  });

  it('starts a new ease from the current time scale when an event arrives mid-ease', () => {
    let flow = stepFlow(sendFlow(createFlow('playing'), 'freeze', 0.4), 0.2);
    flow = sendFlow(flow, 'resume', 0.4);
    expect(flow.state).toBe('playing');
    expect(flow.timeScale).toBeCloseTo(0.5);
    expect(flow.ease.from).toBeCloseTo(0.5);
    expect(flow.ease.to).toBe(1);
  });

  it('returns the same flow when nothing is easing', () => {
    const flow = createFlow('playing');
    expect(stepFlow(flow, 0.016)).toBe(flow);
  });
});

describe('worldDt and the state checks', () => {
  it('scales real seconds by the time scale', () => {
    expect(worldDt(createFlow('playing'), 0.016)).toBeCloseTo(0.016);
    expect(worldDt(createFlow('frozen'), 0.016)).toBe(0);
    const halfway = stepFlow(sendFlow(createFlow('playing'), 'freeze', 0.4), 0.2);
    expect(worldDt(halfway, 0.02)).toBeCloseTo(0.01);
  });

  it('accepts input only while playing', () => {
    expect(['title', 'howto', 'intro', 'playing', 'frozen', 'ended'].filter((state) => acceptsInput(createFlow(state)))).toEqual(['playing']);
  });

  it('treats the title and How to play as the attract screens', () => {
    expect(['title', 'howto', 'intro', 'playing', 'frozen', 'ended'].filter((state) => isAttract(createFlow(state)))).toEqual(['title', 'howto']);
  });

  it('shows the HUD in the dive and over the frozen or ended tank, never on the attract screens or under the intro', () => {
    expect(['title', 'howto', 'intro', 'playing', 'frozen', 'ended'].filter((state) => showsHud(createFlow(state)))).toEqual(['playing', 'frozen', 'ended']);
  });
});

describe('transitionTiming', () => {
  const transition = { tankStopSec: 0.4, dimOpacity: 0.62, modalInSec: 0.35, modalOutSec: 0.25, dimLiftSec: 0.4, modalStartScale: 0.96 };

  it('gives the tank stop, the dim lift and the modal fade', () => {
    const timing = transitionTiming(transition, false);
    expect(timing.tankStopSec).toBe(0.4);
    expect(timing.dimLiftSec).toBe(0.4);
    expect(timing.modal.inMs).toBeCloseTo(350);
    expect(timing.modal.outMs).toBeCloseTo(250);
    expect(timing.modal.startScale).toBe(0.96);
  });

  it('makes every change instant under reduced motion', () => {
    const timing = transitionTiming(transition, true);
    expect([timing.tankStopSec, timing.dimLiftSec, timing.modal.inMs, timing.modal.outMs]).toEqual([0, 0, 0, 0]);
  });
});
