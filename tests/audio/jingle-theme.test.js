import { describe, it, expect } from 'vitest';
import { JINGLE_THEME } from '../../src/audio/jingle-theme.js';
import { SEA_THEME, themeEvents, loopBeats } from '../../src/audio/sea-theme.js';

describe('the jingle theme', () => {
  it('is 16 bars of 4 beats, every bar filled exactly with no overlapping notes', () => {
    expect(JINGLE_THEME.bars).toHaveLength(16);
    expect(loopBeats(JINGLE_THEME)).toBe(64);
    JINGLE_THEME.bars.forEach((bar, index) => {
      for (const voice of ['melody', 'bass']) {
        let end = 0;
        for (const [beat, beats] of bar[voice]) {
          expect(beat, `bar ${index + 1} ${voice}`).toBeGreaterThanOrEqual(end);
          expect(beats).toBeGreaterThan(0);
          end = beat + beats;
        }
        expect(end, `bar ${index + 1} ${voice}`).toBe(JINGLE_THEME.beatsPerBar);
      }
      expect(bar.arp).toHaveLength(4);
    });
  });

  it('opens on three repeated notes (bar 1), repeats them in bar 9, and ends on a held G', () => {
    expect(JINGLE_THEME.bars[0].melody).toEqual([[0, 1, 71], [1, 1, 71], [2, 2, 71]]);
    expect(JINGLE_THEME.bars[15].melody).toEqual([[0, 4, 67]]);
    expect(JINGLE_THEME.bars[8].melody).toEqual(JINGLE_THEME.bars[0].melody);
  });

  it('adds 128 bell events, and leaves the sea theme without any', () => {
    const bells = themeEvents(JINGLE_THEME).filter((event) => event.voice === 'bells');
    expect(bells).toHaveLength((16 * 4) / JINGLE_THEME.bells.every);
    expect(bells).toHaveLength(128);
    expect(bells.every((event) => event.midi === null && event.beats === JINGLE_THEME.bells.gate)).toBe(true);
    expect(themeEvents(SEA_THEME).some((event) => event.voice === 'bells')).toBe(false);
    const seaNotes = SEA_THEME.bars.reduce((sum, bar) => sum + bar.melody.length + bar.bass.length + 8, 0);
    expect(themeEvents(SEA_THEME)).toHaveLength(seaNotes);
  });

  it('keeps the events sorted by beat', () => {
    const beats = themeEvents(JINGLE_THEME).map((event) => event.beat);
    expect(beats).toEqual([...beats].sort((a, b) => a - b));
  });
});
