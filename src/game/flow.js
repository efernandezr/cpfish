// Game flow: which screen the player is on and how fast the tank runs. Pure: no Three.js,
// no DOM; every function returns a new flow, or the same one when nothing changes.
//
//   title    the title screen over the live tank
//   howto    the How to play card (opened from Start or from the menu)
//   intro    the intro video over the running tank, the follow camera settling at spawn (Plan 4g)
//   playing  the player drives the sub
//   frozen   a video or the pause card is open; the tank eases to a stop
//   ended    the End card is open over the stopped tank
//
// timeScale multiplies the world's seconds: 1 runs the tank, 0 stops it. A transition can
// ease it over a few tenths of a second (the video transition) or jump straight there.

import { smoothstep } from './math.js';

const TRANSITIONS = {
  title: { howto: 'howto' },
  howto: { play: 'playing', menu: 'title', intro: 'intro' },
  intro: { play: 'playing' },
  playing: { freeze: 'frozen', end: 'ended' },
  frozen: { resume: 'playing', end: 'ended', menu: 'title' },
  ended: { play: 'playing', menu: 'title' },
};

// The time scale each state settles on. The attract screens and the intro keep the tank alive.
const TIME_SCALE = { title: 1, howto: 1, intro: 1, playing: 1, frozen: 0, ended: 0 };

export function createFlow(state = 'title') {
  if (!(state in TIME_SCALE)) throw new Error(`Unknown flow state: ${state}`);
  return { state, timeScale: TIME_SCALE[state], ease: null };
}

// Moves to the next state. An event the current state does not accept returns the same flow.
// easeSeconds > 0 eases timeScale from its current value to the new state's over that many
// seconds (stepFlow advances it); 0, the default, jumps straight there.
export function sendFlow(flow, event, easeSeconds = 0) {
  const state = TRANSITIONS[flow.state][event];
  if (!state) return flow;
  const to = TIME_SCALE[state];
  if (easeSeconds <= 0 || flow.timeScale === to) return { state, timeScale: to, ease: null };
  return {
    state,
    timeScale: flow.timeScale,
    ease: { from: flow.timeScale, to, duration: easeSeconds, elapsed: 0 },
  };
}

// Advances an ease by dt real seconds. Returns the same flow when nothing is easing.
export function stepFlow(flow, dt) {
  if (!flow.ease) return flow;
  const { from, to, duration } = flow.ease;
  const elapsed = Math.min(flow.ease.elapsed + dt, duration);
  if (elapsed >= duration) return { ...flow, timeScale: to, ease: null };
  return {
    ...flow,
    timeScale: from + (to - from) * smoothstep(elapsed / duration),
    ease: { ...flow.ease, elapsed },
  };
}

// World seconds for one frame: real seconds scaled by the tank's time scale.
export function worldDt(flow, dt) {
  return dt * flow.timeScale;
}

// Only the playing state reads the player's keys and mouse, fires and triggers pieces.
export function acceptsInput(flow) {
  return flow.state === 'playing';
}

// The title and How to play screens show the title camera instead of the follow camera.
export function isAttract(flow) {
  return flow.state === 'title' || flow.state === 'howto';
}

// The HUD shows in the dive and over the frozen or ended tank; the attract screens have none and
// the intro video covers the tank without it (the End card hides it itself).
export function showsHud(flow) {
  return !isAttract(flow) && flow.state !== 'intro';
}

// Durations for the video transition (demo design section 6); every one is 0 under
// prefers-reduced-motion, so the tank stops, the dim changes and the modal appears at once.
export function transitionTiming(transition, reducedMotion) {
  const k = reducedMotion ? 0 : 1;
  return {
    tankStopSec: transition.tankStopSec * k,
    dimLiftSec: transition.dimLiftSec * k,
    modal: {
      inMs: transition.modalInSec * 1000 * k,
      outMs: transition.modalOutSec * 1000 * k,
      startScale: transition.modalStartScale,
    },
  };
}
