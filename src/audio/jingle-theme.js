// The jingle theme (Christmas season, Task 6): the chorus of Jingle Bells in G, in the sea theme's
// format (src/audio/sea-theme.js), played by the same scheduler (src/audio/music.js) at
// config.audio.jingle.bpm. Sixteen bars of four beats: the melody (triangle, bell-like), a bass on
// the root and the fifth, an arpeggio through each bar's chord, and sleigh bells, a burst of
// high-passed noise every half beat. Notes are MIDI numbers; a melody or bass note is
// [beat in the bar, length in beats, note].

const chord = (bass, arp) => ({ bass, arp });
const G = chord([[0, 2, 43], [2, 2, 50]], [55, 59, 62, 67]);
const C = chord([[0, 2, 48], [2, 2, 55]], [60, 64, 67, 72]);
const A7 = chord([[0, 2, 45], [2, 2, 52]], [57, 61, 64, 67]);
const D7 = chord([[0, 2, 50], [2, 2, 45]], [62, 66, 69, 72]);

// Bars 1 to 6, which come back as bars 9 to 14.
const opening = [
  { melody: [[0, 1, 71], [1, 1, 71], [2, 2, 71]], ...G },
  { melody: [[0, 1, 71], [1, 1, 71], [2, 2, 71]], ...G },
  { melody: [[0, 1, 71], [1, 1, 74], [2, 1.5, 67], [3.5, 0.5, 69]], ...G },
  { melody: [[0, 4, 71]], ...G },
  { melody: [[0, 1, 72], [1, 1, 72], [2, 1.5, 72], [3.5, 0.5, 72]], ...C },
  { melody: [[0, 1, 72], [1, 1, 71], [2, 1, 71], [3, 0.5, 71], [3.5, 0.5, 71]], ...G },
];

// The tempo is not here: it comes from config.audio.jingle.bpm, passed through createSound.
export const JINGLE_THEME = {
  beatsPerBar: 4,
  arpGate: 0.5,
  // Sleigh bells: a short burst of noise through a highpass every `every` beats, `gate` beats long.
  bells: { every: 0.5, gate: 0.12 },
  voices: {
    melody: { wave: 'triangle', gain: 0.08, attack: 0.01, release: 0.1 },
    bass: { wave: 'triangle', gain: 0.22, attack: 0.02, release: 0.1 },
    arp: { wave: 'sine', gain: 0.05, attack: 0.005, release: 0.05 },
    bells: { wave: 'noise', highpassHz: 7000, gain: 0.05, attack: 0.002, release: 0.08 },
  },
  bars: [
    ...opening,
    { melody: [[0, 1, 71], [1, 1, 69], [2, 1, 69], [3, 1, 71]], ...A7 },
    { melody: [[0, 2, 69], [2, 2, 74]], ...D7 },
    ...opening,
    { melody: [[0, 1, 74], [1, 1, 74], [2, 1, 72], [3, 1, 69]], ...D7 },
    { melody: [[0, 4, 67]], ...G },
  ],
};
