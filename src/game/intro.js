// The intro video's rules (Plan 4g spec 4, amended 2026-10-04): the URL flag, what the layer
// shows at one moment, and how it ends. The intro plays on every dive from the title's Start
// (Enrique, 2026-10-04; the first version played it once per browser). Pure: no DOM, no video
// element, no window; src/ui/intro-video.js drives the screen and src/game/game.js the flow.

// From the page's query string: ?intro=blue picks the deep-blue ending (the second variant of
// Stop G1); anything else leaves the config's ending.
export function introFromUrl(search) {
  const params = new URLSearchParams(search);
  return { ending: params.get('intro') === 'blue' ? 'blue' : null };
}

// What the layer shows at one moment. videoSec: the video's current time; openSec: wall seconds
// since the layer opened, hidden time excluded; playing: whether playback has begun; duration: the
// video's length once known, else null. reducedMotion shows Skip at once (spec 4.4). The caption
// of the first version was removed on 2026-10-04 (Enrique, after seeing it live).
export function introTimeline({ videoSec, openSec, playing, duration }, intro, reducedMotion = false) {
  return {
    skip: reducedMotion || openSec >= intro.skipDelaySec,
    ring: !playing && openSec >= intro.loadingRingSec,
    giveUp: !playing && openSec >= intro.giveUpSec,
    runLead: playing && duration !== null && duration - videoSec <= intro.runLeadSec,
  };
}

// How the layer leaves (spec 4.5). crossfade: the layer fades out over outMs while `bubbles`
// bubbles rise; blue: the video fades to the deep-blue plate over outMs and the plate lifts over
// liftMs; cut: at once (reduced motion). A skip runs the same ending in skipOutMs. hudFadeMs is
// the HUD's fade afterwards, 0 under reduced motion.
export function endingTiming(intro, { reducedMotion = false, skipped = false, ending = intro.ending } = {}) {
  if (reducedMotion) return { kind: 'cut', outMs: 0, bubbles: 0, hudFadeMs: 0 };
  if (ending === 'blue') {
    const half = (skipped ? intro.skipOutMs : intro.blueFadeMs) / 2;
    return { kind: 'blue', outMs: half, liftMs: half, bubbles: 0, hudFadeMs: intro.hudFadeMs };
  }
  return {
    kind: 'crossfade',
    outMs: skipped ? intro.skipOutMs : intro.crossfadeMs,
    bubbles: intro.bubbles.count,
    hudFadeMs: intro.hudFadeMs,
  };
}
