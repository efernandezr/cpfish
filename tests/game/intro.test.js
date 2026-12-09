import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { introFromUrl, introTimeline, endingTiming } from '../../src/game/intro.js';

const intro = config.intro;

describe('introFromUrl', () => {
  it('leaves the ending to the config without ?intro=blue', () => {
    expect(introFromUrl('')).toEqual({ ending: null });
    expect(introFromUrl('?debug&low')).toEqual({ ending: null });
    expect(introFromUrl('?intro')).toEqual({ ending: null });
    expect(introFromUrl('?intro=other')).toEqual({ ending: null });
  });

  it('picks the blue ending with ?intro=blue', () => {
    expect(introFromUrl('?debug&intro=blue')).toEqual({ ending: 'blue' });
  });
});

describe('introTimeline', () => {
  const at = (videoSec, openSec, playing, duration = 7.072) => introTimeline({ videoSec, openSec, playing, duration }, intro);

  it('shows the poster alone at the open: no Skip, no ring, no caption of any kind', () => {
    expect(at(0, 0, false, null)).toEqual({ skip: false, ring: false, giveUp: false, runLead: false });
  });

  it('shows Skip after skipDelaySec of wall time, at once under reduced motion', () => {
    expect(at(0, 0.49, false).skip).toBe(false);
    expect(at(0, 0.5, false).skip).toBe(true);
    expect(introTimeline({ videoSec: 0, openSec: 0, playing: false, duration: null }, intro, true).skip).toBe(true);
  });

  it('shows the ring after loadingRingSec while not yet playing, and gives up after giveUpSec', () => {
    expect(at(0, 1.49, false).ring).toBe(false);
    expect(at(0, 1.5, false).ring).toBe(true);
    expect(at(0, 1.5, true).ring).toBe(false);
    expect(at(0, 7.99, false).giveUp).toBe(false);
    expect(at(0, 8, false).giveUp).toBe(true);
    expect(at(0, 8, true).giveUp).toBe(false);
  });

  it('asks for the run runLeadSec before the end, once the duration is known', () => {
    expect(at(6.27, 7, true).runLead).toBe(false);
    expect(at(6.28, 7, true).runLead).toBe(true);
    expect(at(7, 7, true).runLead).toBe(true);
    expect(at(6.9, 7, true, null).runLead).toBe(false);
    expect(at(6.9, 7, false).runLead).toBe(false);
  });
});

describe('endingTiming', () => {
  it('crossfades over crossfadeMs with the bubbles, and fades the HUD in', () => {
    expect(endingTiming(intro, {})).toEqual({ kind: 'crossfade', outMs: intro.crossfadeMs, bubbles: intro.bubbles.count, hudFadeMs: intro.hudFadeMs });
  });

  it('runs the same ending faster after a skip', () => {
    expect(endingTiming(intro, { skipped: true })).toEqual({ kind: 'crossfade', outMs: intro.skipOutMs, bubbles: intro.bubbles.count, hudFadeMs: intro.hudFadeMs });
  });

  it('fades through the deep blue in two halves for the blue ending, no bubbles', () => {
    const half = intro.blueFadeMs / 2;
    expect(endingTiming(intro, { ending: 'blue' })).toEqual({ kind: 'blue', outMs: half, liftMs: half, bubbles: 0, hudFadeMs: intro.hudFadeMs });
    expect(endingTiming(intro, { ending: 'blue', skipped: true })).toEqual({ kind: 'blue', outMs: intro.skipOutMs / 2, liftMs: intro.skipOutMs / 2, bubbles: 0, hudFadeMs: intro.hudFadeMs });
  });

  it('cuts at once under reduced motion, whatever the ending or the skip', () => {
    const cut = { kind: 'cut', outMs: 0, bubbles: 0, hudFadeMs: 0 };
    expect(endingTiming(intro, { reducedMotion: true })).toEqual(cut);
    expect(endingTiming(intro, { reducedMotion: true, ending: 'blue', skipped: true })).toEqual(cut);
  });
});
