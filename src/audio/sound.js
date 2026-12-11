import { createMusic } from './music.js';
import { createWater } from './water.js';

// The sound (Plan 4i spec 3.3): the one audio block game.js talks to. It owns up to three sources,
// the song and the jingle (src/audio/music.js, two themes) and the water (src/audio/water.js),
// each on its own player shell with its own AudioContext, and maps the mode onto them: each of
// 'song', 'jingle' and 'water' plays its own source and mutes the others, 'off' mutes all (a muted
// player creates no context and suspends the one it has). Ducking under a team video and the
// silence under the intro video reach all of them, so they apply to whichever source plays. Without Web Audio all stay silent.
export function createSound(themes, audio, options = {}) {
  const song = createMusic(themes.song, audio, options);
  // Built whenever the game hands over a jingle theme; it stays muted, with no AudioContext,
  // unless the dial reaches 'jingle' (with the season off no mode names it).
  const jingle = themes.jingle ? createMusic(themes.jingle, audio, options, audio.jingle?.bpm) : null;
  const water = createWater(audio, options);
  const players = () => [song, jingle, water].filter(Boolean);
  let mode = audio.defaultMode;

  function apply() {
    song.setMuted(mode !== 'song');
    jingle?.setMuted(mode !== 'jingle');
    water.setMuted(mode !== 'water');
  }

  return {
    // The first call starts the source the mode names (or waits for a gesture); the other stays
    // asleep until the mode changes.
    start() {
      apply();
      for (const player of players()) player.start();
    },
    setMode(next) {
      mode = next;
      apply();
    },
    mode: () => mode,
    duck(gain = audio.duckGain) {
      for (const player of players()) player.duck(gain);
    },
    unduck() {
      for (const player of players()) player.unduck();
    },
    // True while the chosen mode's source really sounds: its context running (the browser may hold
    // it until a gesture) and not muted. The sound button's bars move only then.
    playing() {
      const player = { song, jingle, water }[mode];
      const status = player?.status();
      return Boolean(status && !status.muted && status.state === 'running');
    },
    status: () => ({ mode, song: song.status(), ...(jingle ? { jingle: jingle.status() } : {}), water: water.status() }),
    dispose() {
      for (const player of players()) player.dispose();
    },
  };
}
