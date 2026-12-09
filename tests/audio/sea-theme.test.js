import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { SEA_THEME, loopBeats, themeEvents, midiToHz } from '../../src/audio/sea-theme.js';

const PENTATONIC = new Set([0, 2, 4, 7, 9]);

describe('the sea theme', () => {
  it('is 8 bars of 4 beats, about 21 seconds at the configured tempo', () => {
    expect(SEA_THEME.bars).toHaveLength(8);
    expect(loopBeats(SEA_THEME)).toBe(32);
    const seconds = (loopBeats(SEA_THEME) * 60) / config.audio.bpm;
    expect(seconds).toBeGreaterThan(20);
    expect(seconds).toBeLessThan(22);
  });

  it('fills every bar exactly, with no two notes of a voice overlapping', () => {
    SEA_THEME.bars.forEach((bar, index) => {
      for (const voice of ['melody', 'bass']) {
        let end = 0;
        for (const [beat, beats] of bar[voice]) {
          expect(beat, `bar ${index + 1} ${voice}`).toBeGreaterThanOrEqual(end);
          expect(beats).toBeGreaterThan(0);
          end = beat + beats;
        }
        expect(end, `bar ${index + 1} ${voice}`).toBe(SEA_THEME.beatsPerBar);
      }
      expect(bar.arp).toHaveLength(4);
    });
  });

  it('keeps the melody on the C major pentatonic scale, and each voice in its range', () => {
    for (const bar of SEA_THEME.bars) {
      for (const [, , midi] of bar.melody) {
        expect(PENTATONIC.has(midi % 12), `melody note ${midi}`).toBe(true);
        expect(midi).toBeGreaterThanOrEqual(67);
        expect(midi).toBeLessThanOrEqual(88);
      }
      for (const [, , midi] of bar.bass) {
        expect(midi).toBeGreaterThanOrEqual(36);
        expect(midi).toBeLessThanOrEqual(55);
      }
      for (const midi of bar.arp) {
        expect(midi).toBeGreaterThanOrEqual(53);
        expect(midi).toBeLessThanOrEqual(76);
      }
    }
  });

  it('uses a square melody, a triangle bass and a sine arpeggio, all soft', () => {
    expect(SEA_THEME.voices.melody.wave).toBe('square');
    expect(SEA_THEME.voices.bass.wave).toBe('triangle');
    expect(SEA_THEME.voices.arp.wave).toBe('sine');
    for (const voice of Object.values(SEA_THEME.voices)) {
      expect(voice.gain).toBeGreaterThan(0);
      expect(voice.gain).toBeLessThanOrEqual(0.3);
    }
  });
});

describe('themeEvents', () => {
  const events = themeEvents(SEA_THEME);

  it('lists every melody and bass note and eight arpeggio eighths per bar, sorted by beat', () => {
    const count = SEA_THEME.bars.reduce((sum, bar) => sum + bar.melody.length + bar.bass.length + 8, 0);
    expect(events).toHaveLength(count);
    for (let i = 1; i < events.length; i += 1) expect(events[i].beat).toBeGreaterThanOrEqual(events[i - 1].beat);
    expect(events[0].beat).toBe(0);
    expect(events.at(-1).beat + events.at(-1).beats).toBeLessThanOrEqual(loopBeats(SEA_THEME));
  });

  it('plays the arpeggio as short eighths walking up the bar chord', () => {
    const arp = events.filter((event) => event.voice === 'arp' && event.beat < 4);
    expect(arp.map((event) => event.beat)).toEqual([0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]);
    expect(arp.map((event) => event.midi)).toEqual([60, 64, 67, 72, 60, 64, 67, 72]);
    expect(arp[0].beats).toBe(SEA_THEME.arpGate / 2);
  });
});

describe('midiToHz', () => {
  it('tunes A4 to 440 Hz and doubles each octave', () => {
    expect(midiToHz(69)).toBe(440);
    expect(midiToHz(81)).toBeCloseTo(880);
    expect(midiToHz(60)).toBeCloseTo(261.63, 2);
  });
});
