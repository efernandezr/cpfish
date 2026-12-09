// The sea theme (Plan 2b): a short chiptune loop generated in code, no audio file. Pure data and
// two pure helpers; src/audio/music.js plays it with the Web Audio API at config.audio.bpm.
//
// Eight bars of four beats over C, A minor, F and G, twice: a melody on the C major pentatonic
// scale (square wave), a soft bass on the root and the fifth (triangle), and a bubbly arpeggio of
// eighth notes through each bar's chord, every note sliding up a little (sine). Notes are MIDI
// numbers (60 is middle C); a melody or bass note is [beat in the bar, length in beats, note].

export const SEA_THEME = {
  beatsPerBar: 4,
  // Each eighth of the arpeggio sounds for this share of its eighth, so the notes pop apart.
  arpGate: 0.5,
  voices: {
    melody: { wave: 'square', gain: 0.07, attack: 0.01, release: 0.08 },
    bass: { wave: 'triangle', gain: 0.22, attack: 0.02, release: 0.1 },
    // glide: the pitch slides up by this factor over each note, the bubble.
    arp: { wave: 'sine', gain: 0.06, attack: 0.005, release: 0.05, glide: 1.03 },
  },
  bars: [
    {
      melody: [[0, 1, 76], [1, 1, 79], [2, 0.5, 81], [2.5, 0.5, 79], [3, 1, 76]],
      bass: [[0, 2, 36], [2, 2, 43]],
      arp: [60, 64, 67, 72],
    },
    {
      melody: [[0, 1.5, 72], [1.5, 0.5, 74], [2, 1, 76], [3, 1, 69]],
      bass: [[0, 2, 45], [2, 2, 40]],
      arp: [57, 60, 64, 69],
    },
    {
      melody: [[0, 1, 69], [1, 1, 72], [2, 1.5, 74], [3.5, 0.5, 72]],
      bass: [[0, 2, 41], [2, 2, 48]],
      arp: [53, 57, 60, 65],
    },
    {
      melody: [[0, 2, 74], [2, 1, 79], [3, 1, 76]],
      bass: [[0, 2, 43], [2, 2, 50]],
      arp: [55, 59, 62, 67],
    },
    {
      melody: [[0, 1, 79], [1, 0.5, 81], [1.5, 0.5, 79], [2, 1, 76], [3, 1, 74]],
      bass: [[0, 2, 36], [2, 2, 43]],
      arp: [60, 64, 67, 72],
    },
    {
      melody: [[0, 1, 72], [1, 1, 76], [2, 2, 81]],
      bass: [[0, 2, 45], [2, 2, 40]],
      arp: [57, 60, 64, 69],
    },
    {
      melody: [[0, 1, 84], [1, 1, 81], [2, 1, 79], [3, 1, 76]],
      bass: [[0, 2, 41], [2, 2, 48]],
      arp: [53, 57, 60, 65],
    },
    {
      melody: [[0, 1.5, 74], [1.5, 0.5, 76], [2, 2, 72]],
      bass: [[0, 2, 43], [2, 2, 50]],
      arp: [55, 59, 62, 67],
    },
  ],
};

// The loop's length in beats.
export function loopBeats(theme) {
  return theme.bars.length * theme.beatsPerBar;
}

// Every note of the loop as { voice, beat (from the loop's start), beats (its length), midi },
// sorted by beat. The arpeggio plays two eighths per beat, walking up its bar's four notes.
export function themeEvents(theme) {
  const events = [];
  theme.bars.forEach((bar, index) => {
    const start = index * theme.beatsPerBar;
    for (const voice of ['melody', 'bass']) {
      for (const [beat, beats, midi] of bar[voice]) events.push({ voice, beat: start + beat, beats, midi });
    }
    for (let eighth = 0; eighth < theme.beatsPerBar * 2; eighth += 1) {
      events.push({ voice: 'arp', beat: start + eighth / 2, beats: theme.arpGate / 2, midi: bar.arp[eighth % bar.arp.length] });
    }
    // Sleigh bells (the jingle theme): noise bursts every bells.every beats, no pitch.
    if (theme.bells) {
      for (let beat = 0; beat < theme.beatsPerBar; beat += theme.bells.every) {
        events.push({ voice: 'bells', beat: start + beat, beats: theme.bells.gate, midi: null });
      }
    }
  });
  return events.sort((a, b) => a.beat - b.beat);
}

// A MIDI note's frequency in hertz (69 is the A at 440 Hz).
export function midiToHz(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}
